#!/usr/bin/env bun
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourceContentRoot = path.join(root, "src/content/wiki");
const astroDir = path.join(root, ".astro");
const defaultNotes = 1000;
const defaultBudgetMs = 120_000;
const categoryCount = 10;
const topicCount = 25;
const growthStages = ["seedling", "budding", "evergreen"];
const optionPattern = /^--(notes|budget-ms)(?:=(.+))?$/;

function isHelpArg(arg) {
  return arg === "--help" || arg === "-h";
}

function parseOption(arg, nextValue) {
  if (isHelpArg(arg)) {
    return { key: "help", value: true };
  }
  const match = optionPattern.exec(arg);
  if (!match) throw new Error(`Unknown argument: ${arg}`);
  const rawValue = match[2] ?? nextValue();
  return { key: match[1], value: Number(rawValue) };
}

function assertNotesCount(notes) {
  if (!Number.isInteger(notes) || notes < 1) {
    throw new Error("--notes must be a positive integer");
  }
}

function assertBudgetMs(budgetMs) {
  if (!Number.isFinite(budgetMs) || budgetMs <= 0) {
    throw new Error("--budget-ms must be a positive number");
  }
}

function validateOptions(options) {
  assertNotesCount(options.notes);
  assertBudgetMs(options.budgetMs);
}

function parseArgs(argv) {
  const options = { notes: defaultNotes, budgetMs: defaultBudgetMs };
  for (let index = 0; index < argv.length; index += 1) {
    const parsed = parseOption(argv[index], () => argv[++index]);
    options[parsed.key] = parsed.value;
  }
  validateOptions(options);
  return options;
}

function formatSeconds(ms) {
  return `${(ms / 1000).toFixed(1)}s`;
}

function padNumber(value, width) {
  return String(value).padStart(width, "0");
}

function dateForIndex(index) {
  return new Date(Date.UTC(2026, 0, 1 + (index % 365)))
    .toISOString()
    .slice(0, 10);
}

function previousLinks(index, ids) {
  const links = [];
  if (index > 0) links.push(`[[${ids[index - 1]}]]`);
  if (index > 1) links.push(`[[${ids[index - 2]}]]`);
  return links;
}

function linkSentence(links) {
  return links.length > 0
    ? `See ${links.join(" and ")}.`
    : "This is the first synthetic scale note.";
}

function noteContext(index, ids) {
  const category = `category-${padNumber((index % categoryCount) + 1, 2)}`;
  return {
    id: `scale/${category}/note-${padNumber(index + 1, 4)}`,
    category,
    topic: `topic-${padNumber((index % topicCount) + 1, 2)}`,
    date: dateForIndex(index),
    stage: growthStages[index % growthStages.length],
    linkSentence: linkSentence(previousLinks(index, ids)),
  };
}

function noteSource(index, context) {
  const number = index + 1;
  return `---
title: "Scale Note ${padNumber(number, 4)}"
description: "Synthetic scale test note ${number}."
createdAt: ${context.date}
updatedAt: ${context.date}
tags: ["scale", "${context.category}", "${context.topic}"]
isPinned: false
draft: false
aliases: ["scale-alias-${number}"]
growthStage: "${context.stage}"
---

## Overview

${context.linkSentence}

This synthetic note exercises headings, wiki links, tags, and navigation at scale.

## Details

- Item one for note ${number}
- Item two with \`inline code\`
`;
}

function writeSyntheticNotes(contentDir, count) {
  const ids = [];

  for (let index = 0; index < count; index += 1) {
    const context = noteContext(index, ids);
    const notePath = path.join(contentDir, `${context.id}.md`);
    fs.mkdirSync(path.dirname(notePath), { recursive: true });
    fs.writeFileSync(notePath, noteSource(index, context));
    ids.push(context.id);
  }
}

function run(command, args, env) {
  return spawnSync(command, args, {
    cwd: root,
    env,
    encoding: "utf8",
    maxBuffer: 100 * 1024 * 1024,
  });
}

function printOutput(output) {
  const trimmed = output?.trim();
  if (trimmed) console.error(trimmed.slice(-3000));
}

function printFailure(label, result) {
  console.error(`${label} failed with exit code ${result.status ?? 1}`);
  printOutput(result.stdout);
  printOutput(result.stderr);
}

function parseCount(output, pattern) {
  const match = output.match(pattern);
  return match ? Number(match[1]) : null;
}

function printUsage() {
  console.log(`Usage: bun scripts/scale-test.mjs [--notes 1000] [--budget-ms 120000]

Generates synthetic notes in a temporary content directory, builds the site into
a temporary output directory, and runs the wiki link/content validation.`);
}

function createTempDirectories() {
  fs.mkdirSync(astroDir, { recursive: true });
  return {
    contentDir: fs.mkdtempSync(path.join(astroDir, "scale-content-")),
    outDir: fs.mkdtempSync(path.join(astroDir, "scale-dist-")),
  };
}

function buildEnvironment({ contentDir, outDir }) {
  return {
    ...process.env,
    VEKA_CONTENT_DIR: path.relative(root, contentDir),
    VEKA_OUT_DIR: path.relative(root, outDir),
  };
}

function runBuild(env) {
  const started = performance.now();
  const result = run(
    "node",
    ["node_modules/astro/bin/astro.mjs", "build"],
    env,
  );
  return { result, elapsedMs: performance.now() - started };
}

function runWikiCheck(env) {
  const started = performance.now();
  const result = run("bun", ["scripts/check-wiki-links.mjs"], env);
  return { result, elapsedMs: performance.now() - started };
}

function printScaleMetrics(build, check, options) {
  const pages = parseCount(build.result.stdout, /(\d+) page\(s\) built/);
  const pagefindPages = parseCount(
    build.result.stdout,
    /Pagefind indexed (\d+) pages/,
  );
  console.log(`Pages built: ${pages ?? "unknown"}`);
  console.log(`Pagefind indexed: ${pagefindPages ?? "unknown"} pages`);
  console.log(
    `Build time: ${formatSeconds(build.elapsedMs)} (budget ${formatSeconds(options.budgetMs)})`,
  );
  console.log(`Wiki validation time: ${formatSeconds(check.elapsedMs)}`);
  console.log(check.result.stdout.trim());
}

function runScaleValidation(env, options) {
  const build = runBuild(env);
  if (build.result.status !== 0) {
    printFailure("Build", build.result);
    return 1;
  }

  const check = runWikiCheck(env);
  if (check.result.status !== 0) {
    printFailure("Wiki validation", check.result);
    return 1;
  }

  printScaleMetrics(build, check, options);
  if (build.elapsedMs > options.budgetMs) {
    console.error(
      `Build exceeded scale budget: ${formatSeconds(build.elapsedMs)} > ${formatSeconds(options.budgetMs)}`,
    );
    return 1;
  }

  return 0;
}

function cleanup(directories) {
  fs.rmSync(directories.contentDir, { recursive: true, force: true });
  fs.rmSync(directories.outDir, { recursive: true, force: true });
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    printUsage();
    return 0;
  }

  const directories = createTempDirectories();
  try {
    fs.cpSync(sourceContentRoot, directories.contentDir, { recursive: true });
    writeSyntheticNotes(directories.contentDir, options.notes);
    console.log(
      `Scale test: ${options.notes} synthetic notes + existing content`,
    );
    return runScaleValidation(buildEnvironment(directories), options);
  } finally {
    cleanup(directories);
  }
}

process.exit(main());
