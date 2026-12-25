#!/usr/bin/env bun
import { runCaptured } from "./lib/commands.mjs";

const FALLOW_BIN = "node_modules/fallow/bin/fallow";
const CHECKS = [
  {
    name: "dead-code",
    args: ["dead-code", "--format", "compact"],
  },
  {
    name: "dupes",
    args: ["dupes", "--format", "compact", "--fail-on-issues"],
  },
  {
    name: "health",
    args: [
      "health",
      "--format",
      "compact",
      "--complexity",
      "--baseline-mode",
      "identity",
    ],
  },
];

function failureMessage({ name, result }) {
  const detail = [result.stdout.trim(), result.stderr.trim()]
    .filter(Boolean)
    .join("\n");
  return `--- fallow ${name} failed (exit ${result.exitCode}) ---\n${detail.slice(0, 4000)}`;
}

const results = await Promise.all(
  CHECKS.map(async (check) => {
    const result = await runCaptured({
      name: check.name,
      args: ["bun", FALLOW_BIN, ...check.args],
    });
    return { name: check.name, result };
  }),
);

const failures = results.filter(({ result }) => result.exitCode !== 0);
if (failures.length > 0) {
  console.error(failures.map(failureMessage).join("\n"));
  process.exit(1);
}

console.log("Fallow gates passed (dead-code, dupes, health)");
