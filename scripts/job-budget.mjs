#!/usr/bin/env bun
import { BUDGETS_MS, formatMs } from "./budgets.mjs";

const [kind, startValue] = process.argv.slice(2);
const budgetMs = BUDGETS_MS[kind];

if (!budgetMs || !startValue || !/^\d+$/.test(startValue)) {
  console.error(
    "Usage: bun scripts/job-budget.mjs <setup|job> <start-epoch-ms>",
  );
  process.exit(2);
}

const elapsedMs = Math.max(0, Date.now() - Number(startValue));

if (elapsedMs >= budgetMs) {
  console.error(
    `[job-budget] FAIL ${kind}: ${formatMs(elapsedMs)} >= budget ${formatMs(budgetMs)}`,
  );
  process.exit(1);
}

console.log(
  `[job-budget] PASS ${kind}: ${formatMs(elapsedMs)} < ${formatMs(budgetMs)}`,
);

if (process.env.GITHUB_STEP_SUMMARY) {
  const fs = await import("node:fs");
  fs.appendFileSync(
    process.env.GITHUB_STEP_SUMMARY,
    `- job budget ${kind}: ${formatMs(elapsedMs)} / ${formatMs(budgetMs)}\n`,
  );
}
