#!/usr/bin/env bun
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const chromePath = process.env.CHROME_PATH || chromium.executablePath();
const lhciBinary = path.join(root, "node_modules", ".bin", "lhci");

const result = spawnSync(lhciBinary, ["autorun", ...process.argv.slice(2)], {
  cwd: root,
  stdio: "inherit",
  env: { ...process.env, CHROME_PATH: chromePath },
});

process.exit(result.status ?? 1);
