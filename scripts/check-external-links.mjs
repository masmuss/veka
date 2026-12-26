#!/usr/bin/env bun
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SITE } from "../src/lib/site-config.ts";
import {
  classifyExternalStatus,
  extractExternalUrls,
  isIgnoredExternalUrl,
} from "../src/lib/wiki/external-links.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const contentRoot = path.resolve(__dirname, "../src/content/wiki");
const timeoutMs = 10_000;
const concurrency = 4;
const userAgent = "VekaLinkChecker/1.0 (+https://github.com/masmuss/veka)";
const markdownFilePattern = /\.(md|mdx)$/i;

function listMarkdownFiles(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) return listMarkdownFiles(fullPath);
    return markdownFilePattern.test(entry.name) ? [fullPath] : [];
  });
}

function collectTargets() {
  const targets = new Map();

  for (const file of listMarkdownFiles(contentRoot)) {
    const relativePath = path.relative(path.resolve(__dirname, ".."), file);
    const source = fs.readFileSync(file, "utf8");

    for (const url of extractExternalUrls(source)) {
      if (isIgnoredExternalUrl(url, SITE.url)) continue;
      const files = targets.get(url) ?? new Set();
      files.add(relativePath);
      targets.set(url, files);
    }
  }

  return targets;
}

async function fetchStatus(url, method) {
  const response = await fetch(url, {
    method,
    redirect: "follow",
    headers: { "user-agent": userAgent },
    signal: AbortSignal.timeout(timeoutMs),
  });

  await response.body?.cancel();
  return response.status;
}

async function checkUrl(url) {
  let status;
  try {
    status = await fetchStatus(url, "HEAD");
    if (status === 403 || status === 405 || status === 501) {
      status = await fetchStatus(url, "GET");
    }
  } catch (headError) {
    try {
      status = await fetchStatus(url, "GET");
    } catch (getError) {
      const message =
        getError instanceof Error ? getError.message : String(headError);
      return { url, state: "broken", detail: message };
    }
  }

  return { url, status, state: classifyExternalStatus(status) };
}

const targets = collectTargets();
console.log(`Checking ${targets.size} external link(s)...`);

const queue = [...targets.keys()].toSorted((a, b) => a.localeCompare(b));
const results = [];

async function processBatch() {
  const batch = queue.splice(0, concurrency);
  if (batch.length === 0) return;
  results.push(...(await Promise.all(batch.map(checkUrl))));
  await processBatch();
}

await processBatch();
results.sort((a, b) => a.url.localeCompare(b.url));

let brokenCount = 0;
let blockedCount = 0;

for (const result of results) {
  const files = [...(targets.get(result.url) ?? [])].join(", ");
  const statusLabel = result.status ? `HTTP ${result.status}` : result.detail;

  if (result.state === "broken") {
    brokenCount += 1;
    console.error(`broken: ${result.url} (${statusLabel}) in ${files}`);
  } else if (result.state === "blocked") {
    blockedCount += 1;
    console.warn(`blocked: ${result.url} (${statusLabel}) in ${files}`);
  }
}

const okCount = results.length - brokenCount - blockedCount;
console.log(
  `External links checked: ${okCount} ok, ${blockedCount} blocked, ${brokenCount} broken`,
);

if (brokenCount > 0) process.exit(1);
