#!/usr/bin/env bun
import { spawn } from "node:child_process";
import { BUDGETS_MS, formatMs } from "./budgets.mjs";

const rawArgs = process.argv.slice(2);
const [name, ...rest] = rawArgs;

if (!name || rest.length === 0) {
  console.error(
    "Usage: bun scripts/budget.mjs <lint|format|links|typecheck|test|build> -- <command...>",
  );
  process.exit(2);
}

const budgetMs = BUDGETS_MS[name];
if (!budgetMs) {
  console.error(
    `Unknown budget "${name}". Known: ${Object.keys(BUDGETS_MS).join(", ")}`,
  );
  process.exit(2);
}

const command = rest[0] === "--" ? rest.slice(1) : rest;
const started = performance.now();
let timedOut = false;
let settled = false;
let timer = null;
let hardKillTimer = null;

function killProcessTree(child, signal) {
  try {
    if (process.platform !== "win32" && child.pid) {
      process.kill(-child.pid, signal);
    } else {
      child.kill(signal);
    }
  } catch {
    // The process may have exited between the timeout and the signal.
  }
}

function finish(exitCode) {
  if (settled) return;
  settled = true;
  if (timer) clearTimeout(timer);
  if (hardKillTimer) clearTimeout(hardKillTimer);
  process.exit(exitCode);
}

const child = spawn(command[0], command.slice(1), {
  stdio: "inherit",
  env: process.env,
  detached: process.platform !== "win32",
});

timer = setTimeout(() => {
  timedOut = true;
  killProcessTree(child, "SIGTERM");
  hardKillTimer = setTimeout(() => {
    killProcessTree(child, "SIGKILL");
  }, 500);
}, budgetMs);

child.on("error", (error) => {
  const elapsedMs = Math.round(performance.now() - started);
  console.error(
    `[budget] FAIL ${name}: ${error.message} after ${formatMs(elapsedMs)} (budget ${formatMs(budgetMs)})`,
  );
  finish(1);
});

child.on("close", (code, signal) => {
  const elapsedMs = Math.round(performance.now() - started);
  if (timedOut || elapsedMs >= budgetMs) {
    console.error(
      `[budget] FAIL ${name}: ${formatMs(elapsedMs)} (${elapsedMs}ms) ${timedOut ? "reached" : "exceeded"} budget of ${formatMs(budgetMs)} (${budgetMs}ms)${signal ? ` [signal ${signal}]` : ""}`,
    );
    finish(1);
  }
  const exitCode = code ?? (signal ? 1 : 0);
  if (exitCode !== 0) {
    console.error(
      `[budget] FAIL ${name}: command exited with ${exitCode} after ${formatMs(elapsedMs)} (budget ${formatMs(budgetMs)})`,
    );
    finish(exitCode);
  }
  console.log(
    `[budget] PASS ${name}: ${formatMs(elapsedMs)} (${elapsedMs}ms) < ${formatMs(budgetMs)} (${budgetMs}ms)`,
  );
  finish(0);
});
