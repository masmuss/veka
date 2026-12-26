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

function parseArgs(argv) {
  const options = { notes: defaultNotes, budgetMs: defaultBudgetMs };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--help" || arg === "-h") {
      options.help = true;
    } else if (arg === "--notes") {
      options.notes = Number(argv[++index]);
    } else if (arg.startsWith("--notes=")) {
      options.notes = Number(arg.slice("--notes=".length));
    } else if (arg === "--budget-ms") {
      options.budgetMs = Number(argv[++index]);
    } else if (arg.startsWith("--budget-ms=")) {
      options.budgetMs = Number(arg.slice("--budget-ms=".length));
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  if (!Number.isInteger(options.notes) || options.notes < 1) {
    throw new Error("--notes must be a positive integer");
  }
  if (!Number.isFinite(options.budgetMs) || options.budgetMs <= 0) {
    throw new Error("--budget-ms must be a positive number");
  }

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

function writeSyntheticNotes(contentDir, count) {
  const ids = [];

  for (let index = 0; index < count; index += 1) {
    const category = `category-${padNumber((index % categoryCount) + 1, 2)}`;
    const id = `scale/${category}/note-${padNumber(index + 1, 4)}`;
    const notePath = path.join(contentDir, `${id}.md`);
    const previousLinks = [];

    if (index > 0) previousLinks.push(`[[${ids[index - 1]}]]`);
    if (index > 1) previousLinks.push(`[[${ids[index - 2]}]]`);

    const linkSentence =
      previousLinks.length > 0
        ? `See ${previousLinks.join(" and ")}.`
        : "This is the first synthetic scale note.";
    const date = dateForIndex(index);
    const topic = `topic-${padNumber((index % topicCount) + 1, 2)}`;
    const stage = growthStages[index % growthStages.length];

    const source = `---
title: "Scale Note ${padNumber(index + 1, 4)}"
description: "Synthetic scale test note ${index + 1}."
createdAt: ${date}
updatedAt: ${date}
tags: ["scale", "${category}", "${topic}"]
isPinned: false
draft: false
aliases: ["scale-alias-${index + 1}"]
growthStage: "${stage}"
---

## Overview

${linkSentence}

This synthetic note exercises headings, wiki links, tags, and navigation at scale.

## Details

- Item one for note ${index + 1}
- Item two with \`inline code\`
`;

    fs.mkdirSync(path.dirname(notePath), { recursive: true });
    fs.writeFileSync(notePath, source);
    ids.push(id);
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

function printFailure(label, result) {
  console.error(`${label} failed with exit code ${result.status ?? 1}`);
  if (result.stdout?.trim()) console.error(result.stdout.trim().slice(-3000));
  if (result.stderr?.trim()) console.error(result.stderr.trim().slice(-3000));
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    console.log(`Usage: bun scripts/scale-test.mjs [--notes 1000] [--budget-ms 120000]

Generates synthetic notes in a temporary content directory, builds the site into
a temporary output directory, and runs the wiki link/content validation.`);
    return 0;
  }

  fs.mkdirSync(astroDir, { recursive: true });
  const contentDir = fs.mkdtempSync(path.join(astroDir, "scale-content-"));
  const outDir = fs.mkdtempSync(path.join(astroDir, "scale-dist-"));
  const env = {
    ...process.env,
    VEKA_CONTENT_DIR: path.relative(root, contentDir),
    VEKA_OUT_DIR: path.relative(root, outDir),
  };

  try {
    fs.cpSync(sourceContentRoot, contentDir, { recursive: true });
    writeSyntheticNotes(contentDir, options.notes);
    console.log(
      `Scale test: ${options.notes} synthetic notes + existing content`,
    );

    const buildStarted = performance.now();
    const build = run(
      "node",
      ["node_modules/astro/bin/astro.mjs", "build"],
      env,
    );
    const buildMs = performance.now() - buildStarted;

    if (build.status !== 0) {
      printFailure("Build", build);
      return 1;
    }

    const pagesMatch = build.stdout.match(/(\d+) page\(s\) built/);
    const pagefindMatch = build.stdout.match(/Pagefind indexed (\d+) pages/);
    const pages = pagesMatch ? Number(pagesMatch[1]) : null;
    const pagefindPages = pagefindMatch ? Number(pagefindMatch[1]) : null;

    const checkStarted = performance.now();
    const check = run("bun", ["scripts/check-wiki-links.mjs"], env);
    const checkMs = performance.now() - checkStarted;

    if (check.status !== 0) {
      printFailure("Wiki validation", check);
      return 1;
    }

    console.log(`Pages built: ${pages ?? "unknown"}`);
    console.log(`Pagefind indexed: ${pagefindPages ?? "unknown"} pages`);
    console.log(
      `Build time: ${formatSeconds(buildMs)} (budget ${formatSeconds(options.budgetMs)})`,
    );
    console.log(`Wiki validation time: ${formatSeconds(checkMs)}`);
    console.log(check.stdout.trim());

    if (buildMs > options.budgetMs) {
      console.error(
        `Build exceeded scale budget: ${formatSeconds(buildMs)} > ${formatSeconds(options.budgetMs)}`,
      );
      return 1;
    }

    return 0;
  } finally {
    fs.rmSync(contentDir, { recursive: true, force: true });
    fs.rmSync(outDir, { recursive: true, force: true });
  }
}

process.exit(main());
