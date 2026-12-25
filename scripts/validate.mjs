#!/usr/bin/env bun
import { BUDGETS_MS, formatMs } from "./budgets.mjs";
import { runCaptured } from "./lib/commands.mjs";

const CHECK_DEFS = {
  lint: {
    args: ["bun", "lint", "--no-script", "--type-aware"],
    budgetMs: BUDGETS_MS.lint,
  },
  format: {
    args: ["bun", "fmt", "--check", "--no-script"],
    budgetMs: BUDGETS_MS.format,
  },
  links: {
    args: ["bun", "scripts/check-wiki-links.mjs"],
    budgetMs: BUDGETS_MS.links,
  },
  fallow: {
    args: ["bun", "scripts/fallow-gate.mjs"],
    budgetMs: BUDGETS_MS.fallow,
  },
  test: {
    args: ["bun", "test", "--isolate=modules", "--randomize"],
    budgetMs: BUDGETS_MS.test,
  },
  typecheck: {
    args: [
      "bun",
      "check",
      "--runExternalCode",
      "--no-script",
      "--no-pretty",
      "-p",
      "tsconfig.check.json",
    ],
    budgetMs: BUDGETS_MS.typecheck,
  },
  build: {
    args: ["node", "node_modules/astro/bin/astro.mjs", "build"],
    budgetMs: BUDGETS_MS.build,
  },
};

function usage() {
  console.log(
    "Usage: bun scripts/validate.mjs [--only lint,format,links,fallow] [--verbose]",
  );
}

let verbose = false;
let only = null;

for (let i = 2; i < process.argv.length; i += 1) {
  const arg = process.argv[i];
  if (arg === "--verbose") {
    verbose = true;
  } else if (arg === "--only") {
    only = process.argv[++i];
    if (!only) {
      console.error("Missing value after --only");
      process.exit(2);
    }
  } else if (arg.startsWith("--only=")) {
    only = arg.slice("--only=".length);
  } else if (arg === "--help" || arg === "-h") {
    usage();
    process.exit(0);
  } else {
    console.error(`Unknown argument: ${arg}`);
    usage();
    process.exit(2);
  }
}

const selected = new Set(
  only
    ? only
        .split(",")
        .map((name) => name.trim())
        .filter(Boolean)
    : Object.keys(CHECK_DEFS),
);

for (const name of selected) {
  if (!CHECK_DEFS[name]) {
    console.error(
      `Unknown check "${name}". Known: ${Object.keys(CHECK_DEFS).join(", ")}`,
    );
    process.exit(2);
  }
}

async function runCheck(name) {
  const def = CHECK_DEFS[name];
  console.log(`[validate] start ${name}`);
  const result = await runCaptured({
    name,
    args: def.args,
    timeoutMs: def.budgetMs,
  });
  const budgetExceeded =
    def.budgetMs != null &&
    (result.timedOut || result.elapsedMs >= def.budgetMs);
  const ok = result.exitCode === 0 && !budgetExceeded;

  const budgetLabel =
    def.budgetMs != null ? ` / budget ${formatMs(def.budgetMs)}` : "";
  const status = ok ? "PASS" : "FAIL";
  let reason = "ok";
  if (budgetExceeded) {
    reason = result.timedOut
      ? "budget exceeded (terminated)"
      : "budget exceeded";
  } else if (result.exitCode !== 0) {
    reason = `exit ${result.exitCode}`;
  }
  console.log(
    `[validate] ${status} ${name} (${formatMs(result.elapsedMs)}${budgetLabel}, ${reason})`,
  );

  if (!ok || verbose) {
    if (result.stdout.trim()) {
      console.log(`--- ${name} stdout ---\n${result.stdout.trimEnd()}`);
    }
    if (result.stderr.trim()) {
      console.error(`--- ${name} stderr ---\n${result.stderr.trimEnd()}`);
    }
  }

  return {
    ...result,
    budgetMs: def.budgetMs,
    budgetExceeded,
  };
}

async function runSequential(names, index = 0, results = []) {
  if (index >= names.length) return results;
  const result = await runCheck(names[index]);
  results.push(result);
  return runSequential(names, index + 1, results);
}

const started = performance.now();
if (selected.has("typecheck")) {
  console.log("[validate] sync astro");
  const sync = await runCaptured({
    name: "sync",
    args: ["bun", "--bun", "node_modules/astro/bin/astro.mjs", "sync"],
    timeoutMs: 15_000,
  });
  if (sync.exitCode !== 0) {
    if (sync.stdout.trim()) console.log(sync.stdout.trimEnd());
    if (sync.stderr.trim()) console.error(sync.stderr.trimEnd());
    console.error(
      `[validate] FAILED astro sync after ${formatMs(sync.elapsedMs)}`,
    );
    process.exit(1);
  }
  console.log(`[validate] PASS sync (${formatMs(sync.elapsedMs)})`);
}
const names = Object.keys(CHECK_DEFS).filter((name) => selected.has(name));
const results = await runSequential(names);
const failures = results.filter(
  (result) => result.exitCode !== 0 || result.budgetExceeded,
);
const wallMs = Math.round(performance.now() - started);

if (failures.length > 0) {
  console.error(
    `[validate] FAILED ${failures.length}/${results.length} check(s) in ${formatMs(wallMs)}:`,
  );
  for (const failure of failures) {
    const reasons = [];
    if (failure.budgetExceeded) {
      reasons.push(
        `${formatMs(failure.elapsedMs)} >= budget ${formatMs(failure.budgetMs)}`,
      );
    } else if (failure.exitCode !== 0) {
      reasons.push(`exit ${failure.exitCode}`);
    }
    console.error(`  - ${failure.name}: ${reasons.join(", ")}`);
  }
  process.exit(1);
}

console.log(
  `[validate] PASS ${results.length} check(s) in ${formatMs(wallMs)}`,
);
