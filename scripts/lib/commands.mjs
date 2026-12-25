import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);

export function killProcessTree(child, signal) {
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

export function runCaptured({
  name,
  args,
  cwd = ROOT,
  env = process.env,
  timeoutMs = null,
}) {
  return new Promise((resolve) => {
    const started = performance.now();
    let stdout = "";
    let stderr = "";
    let settled = false;
    let timedOut = false;
    let timer = null;
    let hardKillTimer = null;

    const finish = (result) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      if (hardKillTimer) clearTimeout(hardKillTimer);
      resolve({ name, args, ...result });
    };

    let child;
    try {
      child = spawn(args[0], args.slice(1), {
        cwd,
        env,
        stdio: ["ignore", "pipe", "pipe"],
        detached: process.platform !== "win32",
      });
    } catch (error) {
      finish({
        exitCode: 1,
        signal: null,
        timedOut: false,
        elapsedMs: Math.round(performance.now() - started),
        stdout,
        stderr: `${stderr}${error?.stack ?? String(error)}\n`,
      });
      return;
    }

    if (timeoutMs != null) {
      timer = setTimeout(() => {
        timedOut = true;
        killProcessTree(child, "SIGTERM");
        hardKillTimer = setTimeout(() => {
          killProcessTree(child, "SIGKILL");
        }, 500);
      }, timeoutMs);
    }

    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("error", (error) => {
      stderr += `${error?.stack ?? String(error)}\n`;
      finish({
        exitCode: 1,
        signal: null,
        timedOut,
        elapsedMs: Math.round(performance.now() - started),
        stdout,
        stderr,
      });
    });
    child.on("close", (code, signal) => {
      finish({
        exitCode: code ?? (signal ? 1 : 0),
        signal,
        timedOut,
        elapsedMs: Math.round(performance.now() - started),
        stdout,
        stderr,
      });
    });
  });
}
