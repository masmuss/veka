import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildWikiIndex,
  extractWikiLinks,
  resolveWikiTarget,
} from "../src/lib/wiki/wiki-links.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const contentRoot = path.resolve(__dirname, "../src/content/wiki");

function collectMarkdownFiles(dir) {
  return fs.readdirSync(dir, { recursive: true }).filter((file) => {
    return typeof file === "string" && /\.(md|mdx)$/.test(file);
  });
}

const files = collectMarkdownFiles(contentRoot);
const ids = files.map((file) =>
  file.replace(/\\/g, "/").replace(/\.(md|mdx)$/, ""),
);
const index = buildWikiIndex(ids);

const duplicateBasenames = new Map();
for (const id of ids) {
  const basename = id.split("/").pop();
  const list = duplicateBasenames.get(basename) ?? [];
  list.push(id);
  duplicateBasenames.set(basename, list);
}

const errors = [];
const warnings = [];

for (const [basename, matches] of duplicateBasenames) {
  if (matches.length > 1) {
    warnings.push(
      `Duplicate basename "${basename}": ${matches.join(", ")} (use path-qualified links)`,
    );
  }
}

for (const file of files) {
  const relative = file.replace(/\\/g, "/");
  const source = fs.readFileSync(path.join(contentRoot, file), "utf8");

  for (const link of extractWikiLinks(source)) {
    const resolution = resolveWikiTarget(link.target, index);
    if (resolution.ambiguous.length > 0) {
      errors.push(
        `${relative}: ambiguous wiki link [[${link.target}]] matches ${resolution.ambiguous.join(", ")}`,
      );
    } else if (!resolution.id) {
      errors.push(`${relative}: broken wiki link [[${link.target}]]`);
    }
  }
}

for (const warning of warnings) {
  console.warn(`warning: ${warning}`);
}

if (errors.length > 0) {
  for (const error of errors) {
    console.error(`error: ${error}`);
  }
  process.exit(1);
}

console.log(
  `Wiki links OK (${files.length} files, ${warnings.length} warning(s))`,
);
