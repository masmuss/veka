#!/usr/bin/env bun
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import lhciPackage from "@lhci/cli/package.json" with { type: "json" };
import { chromium } from "@playwright/test";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const chromePath = process.env.CHROME_PATH || chromium.executablePath();
const lhciBinary = path.resolve(
  root,
  "node_modules/@lhci/cli",
  lhciPackage.bin.lhci,
);

const result = spawnSync(lhciBinary, ["autorun", ...process.argv.slice(2)], {
  cwd: root,
  stdio: "inherit",
  env: { ...process.env, CHROME_PATH: chromePath },
});

process.exit(result.status ?? 1);
