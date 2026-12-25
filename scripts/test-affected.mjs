#!/usr/bin/env bun
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import ts from "typescript";
import { ROOT } from "./lib/commands.mjs";

const TEST_FILE_PATTERN = /\.test\.[cm]?[jt]sx?$/;
const SOURCE_EXTENSIONS = [
  ".ts",
  ".tsx",
  ".mts",
  ".cts",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".json",
];
const SKIP_DIRECTORIES = new Set([
  ".astro",
  ".fallow",
  ".git",
  "dist",
  "node_modules",
]);
const RERUN_ALL_INPUTS = [
  "package.json",
  "bun.lock",
  "bun.lockb",
  "tsconfig.json",
  "tsconfig.check.json",
  "bunfig.toml",
  "astro.config.mjs",
  "scripts/test-affected.mjs",
  "scripts/lib/commands.mjs",
];
const RERUN_ALL_PREFIXES = ["tests/helpers/", "tests/setup"];
const FALLBACK_IMPORT_PATTERN =
  /(?:from\s+|import\s*\(\s*|import\s+|require\s*\(\s*)["']([^"']+)["']/g;

function toPosix(filePath) {
  return filePath.split(path.sep).join("/");
}

function relativeToRoot(filePath) {
  return toPosix(path.relative(ROOT, filePath));
}

function stripKnownExtension(filePath) {
  const extension = path.extname(filePath);
  return SOURCE_EXTENSIONS.includes(extension)
    ? filePath.slice(0, -extension.length)
    : filePath;
}

function runGit(args) {
  const result = spawnSync("git", args, { cwd: ROOT, encoding: "utf8" });
  if (result.status !== 0) {
    throw new Error(
      `git ${args.join(" ")} failed: ${(result.stderr || "").trim()}`,
    );
  }
  return result.stdout;
}

function revisionExists(ref) {
  const result = spawnSync(
    "git",
    ["rev-parse", "--verify", `${ref}^{commit}`],
    {
      cwd: ROOT,
      encoding: "utf8",
    },
  );
  return result.status === 0;
}

function parseArgs(argv) {
  const options = { base: null, head: null, all: false, list: false };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--all") options.all = true;
    else if (arg === "--list") options.list = true;
    else if (arg === "--base" || arg === "--head") {
      const value = argv[index + 1];
      if (!value) throw new Error(`Missing value after ${arg}`);
      options[arg.slice(2)] = value;
      index += 1;
    } else if (arg.startsWith("--base=")) options.base = arg.slice(7);
    else if (arg.startsWith("--head=")) options.head = arg.slice(7);
    else if (arg === "--help" || arg === "-h") options.help = true;
    else throw new Error(`Unknown argument: ${arg}`);
  }
  return options;
}

function printUsage() {
  console.log(`Usage: bun scripts/test-affected.mjs [--base <ref>] [--head <ref>] [--all] [--list]

Runs only tests whose import graph reaches a changed file.
Local usage compares the working tree (plus untracked files) against origin/dev or origin/main.
PR usage passes --base and --head explicitly.
Rerun-all inputs: ${RERUN_ALL_INPUTS.join(", ")}, ${RERUN_ALL_PREFIXES.join(", ")}`);
}

function collectTestFiles() {
  const tests = [];
  function walk(directory) {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (!SKIP_DIRECTORIES.has(entry.name)) {
          walk(path.join(directory, entry.name));
        }
      } else if (entry.isFile() && TEST_FILE_PATTERN.test(entry.name)) {
        tests.push(path.join(directory, entry.name));
      }
    }
  }
  walk(ROOT);
  return tests.toSorted((a, b) => a.localeCompare(b));
}

function resolveImport(fromFile, specifier) {
  if (
    specifier.startsWith("node:") ||
    specifier.startsWith("bun:") ||
    specifier.startsWith("http://") ||
    specifier.startsWith("https://")
  ) {
    return null;
  }

  let basePath;
  if (specifier.startsWith("@/")) {
    basePath = path.join(ROOT, "src", specifier.slice(2));
  } else if (specifier.startsWith(".")) {
    basePath = path.resolve(path.dirname(fromFile), specifier);
  } else if (specifier.startsWith("/")) {
    basePath = path.join(ROOT, specifier.slice(1));
  } else {
    return null;
  }

  const candidates = [basePath];
  const extension = path.extname(basePath);
  if (extension) {
    const stem = basePath.slice(0, -extension.length);
    for (const sourceExtension of SOURCE_EXTENSIONS) {
      candidates.push(`${stem}${sourceExtension}`);
    }
    for (const replacement of [".ts", ".tsx", ".mts"]) {
      if (extension === ".js" || extension === ".jsx") {
        candidates.push(`${stem}${replacement}`);
      }
    }
  } else {
    for (const sourceExtension of SOURCE_EXTENSIONS) {
      candidates.push(`${basePath}${sourceExtension}`);
    }
  }
  for (const sourceExtension of SOURCE_EXTENSIONS) {
    candidates.push(path.join(basePath, `index${sourceExtension}`));
  }

  for (const candidate of candidates) {
    try {
      if (fs.statSync(candidate).isFile()) return { file: candidate };
    } catch {
      // Try the next candidate extension.
    }
  }

  return { unresolved: basePath };
}

function parseTypeScriptImports(filePath, source) {
  const sourceFile = ts.createSourceFile(
    filePath,
    source,
    ts.ScriptTarget.Latest,
    true,
  );
  const specifiers = [];
  function visit(node) {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      specifiers.push(node.moduleSpecifier.text);
    } else if (ts.isCallExpression(node)) {
      const [argument] = node.arguments;
      const isDynamicImport =
        node.expression.kind === ts.SyntaxKind.ImportKeyword;
      const isRequire =
        ts.isIdentifier(node.expression) && node.expression.text === "require";
      if (
        (isDynamicImport || isRequire) &&
        argument &&
        ts.isStringLiteral(argument)
      ) {
        specifiers.push(argument.text);
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(sourceFile);
  return specifiers;
}

function parseAstroImports(source) {
  const frontmatter = source.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  return frontmatter
    ? parseTypeScriptImports("frontmatter.ts", frontmatter[1])
    : [];
}

function extractSpecifiers(filePath, source) {
  const extension = path.extname(filePath);
  if (
    [".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs"].includes(
      extension,
    )
  ) {
    return parseTypeScriptImports(filePath, source);
  }
  if (extension === ".astro") return parseAstroImports(source);
  if ([".json", ".css", ".md", ".mdx"].includes(extension)) return [];
  const specifiers = [];
  for (const match of source.matchAll(FALLBACK_IMPORT_PATTERN)) {
    specifiers.push(match[1]);
  }
  return specifiers;
}

function createDependencyResolver() {
  const dependencyCache = new Map();
  const unresolvedByFile = new Map();
  let incomplete = false;

  function getDirectDependencies(filePath) {
    if (dependencyCache.has(filePath)) return dependencyCache.get(filePath);
    let specifiers = [];
    try {
      const source = fs.readFileSync(filePath, "utf8");
      specifiers = extractSpecifiers(filePath, source);
    } catch (error) {
      incomplete = true;
      console.warn(
        `[test-affected] could not parse ${relativeToRoot(filePath)}: ${error.message}`,
      );
    }
    const resolved = [];
    const unresolved = [];
    for (const specifier of specifiers) {
      const target = resolveImport(filePath, specifier);
      if (!target) continue;
      if (target.file) resolved.push(target.file);
      else if (target.unresolved) unresolved.push(target.unresolved);
    }
    const entry = { resolved, unresolved };
    dependencyCache.set(filePath, entry);
    unresolvedByFile.set(filePath, unresolved);
    return entry;
  }

  function collectClosure(testFile) {
    const files = new Set();
    const unresolved = new Set();
    const stack = [testFile];
    while (stack.length > 0) {
      const current = stack.pop();
      if (files.has(current)) continue;
      files.add(current);
      const direct = getDirectDependencies(current);
      for (const target of direct.resolved) {
        if (!files.has(target)) stack.push(target);
      }
      for (const target of direct.unresolved) unresolved.add(target);
    }
    return { files, unresolved };
  }

  return {
    collectClosure,
    isIncomplete: () => incomplete,
  };
}

function changedBetween(base, head) {
  const output = runGit(
    ["diff", "--name-only", "--no-renames", base, head ?? undefined].filter(
      Boolean,
    ),
  );
  const files = output.split(/\r?\n/).filter(Boolean);
  if (!head) {
    const untracked = runGit(["ls-files", "--others", "--exclude-standard"])
      .split(/\r?\n/)
      .filter(Boolean);
    files.push(...untracked);
  }
  return [...new Set(files)].toSorted((a, b) => a.localeCompare(b));
}

function findLocalBase() {
  for (const candidate of ["origin/dev", "origin/main", "dev", "main"]) {
    if (!revisionExists(candidate)) continue;
    const mergeBase = spawnSync("git", ["merge-base", "HEAD", candidate], {
      cwd: ROOT,
      encoding: "utf8",
    });
    if (mergeBase.status === 0 && mergeBase.stdout.trim()) {
      return mergeBase.stdout.trim();
    }
  }
  if (revisionExists("HEAD~1")) return "HEAD~1";
  return null;
}

function runTests(testFiles) {
  const args = ["test", "--isolate=modules", "--randomize"];
  if (testFiles) args.push(...testFiles.map(relativeToRoot));
  const result = spawnSync("bun", args, { cwd: ROOT, stdio: "inherit" });
  process.exit(result.status ?? 1);
}

let options;
try {
  options = parseArgs(process.argv.slice(2));
} catch (error) {
  console.error(`[test-affected] ${error.message}`);
  process.exit(2);
}

if (options.help) {
  printUsage();
  process.exit(0);
}

const allTests = collectTestFiles();
if (allTests.length === 0) {
  console.log("[test-affected] no test files found");
  process.exit(0);
}

if (options.all) {
  console.log(`[test-affected] running all ${allTests.length} test file(s)`);
  if (options.list) {
    for (const testFile of allTests) console.log(relativeToRoot(testFile));
    process.exit(0);
  }
  runTests(null);
}

let base = options.base || process.env.BASE_SHA || null;
let head = options.head || process.env.HEAD_SHA || null;
let changedFiles = [];
let selectionFailed = null;

try {
  if (base && head) {
    changedFiles = changedBetween(base, head);
  } else if (base) {
    changedFiles = changedBetween(base, null);
  } else {
    const resolvedBase = findLocalBase();
    if (!resolvedBase) throw new Error("no base revision found");
    base = resolvedBase;
    changedFiles = changedBetween(base, null);
  }
} catch (error) {
  selectionFailed = error.message;
}

if (selectionFailed) {
  console.warn(
    `[test-affected] selection failed (${selectionFailed}); running all tests`,
  );
  if (options.list) {
    for (const testFile of allTests) console.log(relativeToRoot(testFile));
    process.exit(0);
  }
  runTests(null);
}

const changedRelative = changedFiles.map(toPosix);
const rerunAllTrigger = changedRelative.find(
  (file) =>
    RERUN_ALL_INPUTS.includes(file) ||
    RERUN_ALL_PREFIXES.some((prefix) => file.startsWith(prefix)),
);

console.log(
  `[test-affected] diff ${base ?? "n/a"}..${head ?? "working tree"}: ${changedFiles.length} changed file(s)`,
);
if (changedFiles.length > 0) {
  console.log(`[test-affected] changed: ${changedRelative.join(", ")}`);
}
console.log(
  `[test-affected] rerun-all inputs: ${RERUN_ALL_INPUTS.join(", ")}, ${RERUN_ALL_PREFIXES.join(", ")}`,
);

let selectedTests = allTests;
if (rerunAllTrigger) {
  console.log(
    `[test-affected] rerun-all triggered by ${rerunAllTrigger}; running all ${allTests.length} test file(s)`,
  );
} else {
  const resolver = createDependencyResolver();
  const changedAbsolute = changedRelative.map((file) =>
    path.resolve(ROOT, file),
  );
  const changedStems = new Set(changedAbsolute.map(stripKnownExtension));
  selectedTests = allTests.filter((testFile) => {
    const closure = resolver.collectClosure(testFile);
    const changedMatch = changedAbsolute.some((file) =>
      closure.files.has(file),
    );
    const unresolvedMatch = [...closure.unresolved].some((target) => {
      return (
        changedAbsolute.includes(target) ||
        changedStems.has(stripKnownExtension(target))
      );
    });
    return changedMatch || unresolvedMatch;
  });
  if (resolver.isIncomplete()) {
    console.warn(
      "[test-affected] import graph was incomplete; running all tests",
    );
    selectedTests = allTests;
  }
  console.log(
    `[test-affected] selected ${selectedTests.length}/${allTests.length} test file(s): ${selectedTests.map(relativeToRoot).join(", ") || "(none)"}`,
  );
}

if (options.list) {
  for (const testFile of selectedTests) console.log(relativeToRoot(testFile));
  process.exit(0);
}

if (selectedTests.length === 0) {
  console.log(
    "[test-affected] no tests reachable from diff; skipping test run",
  );
  process.exit(0);
}

runTests(selectedTests);
