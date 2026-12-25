#!/usr/bin/env bun
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./lib/commands.mjs";

if (process.env.CI || process.env.HK_SKIP_INSTALL === "1") {
  process.exit(0);
}

if (!fs.existsSync(path.join(ROOT, ".git"))) {
  process.exit(0);
}

const hkCheck = spawnSync("hk", ["--version"], { stdio: "ignore" });
if (hkCheck.error) {
  console.warn(
    "hk is not installed; skipping git hook setup. Install hk from https://hk.jdx.dev/getting_started.html to enable local hooks.",
  );
  process.exit(0);
}

const install = spawnSync("hk", ["install", "--force"], {
  cwd: ROOT,
  stdio: "inherit",
});
process.exit(install.status ?? 1);
