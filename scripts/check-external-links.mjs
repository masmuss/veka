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

function addTarget(targets, url, relativePath) {
  const files = targets.get(url) ?? new Set();
  files.add(relativePath);
  targets.set(url, files);
}

function collectFileTargets(targets, file) {
  const relativePath = path.relative(path.resolve(__dirname, ".."), file);
  const source = fs.readFileSync(file, "utf8");

  for (const url of extractExternalUrls(source)) {
    if (!isIgnoredExternalUrl(url, SITE.url)) {
      addTarget(targets, url, relativePath);
    }
  }
}

function collectTargets() {
  const targets = new Map();
  for (const file of listMarkdownFiles(contentRoot)) {
    collectFileTargets(targets, file);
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

function needsGetFallback(status) {
  return status === 403 || status === 405 || status === 501;
}

async function fetchHeadStatus(url) {
  try {
    return await fetchStatus(url, "HEAD");
  } catch {
    return null;
  }
}

async function resolveStatus(url) {
  const headStatus = await fetchHeadStatus(url);
  if (headStatus !== null && !needsGetFallback(headStatus)) {
    return headStatus;
  }
  return fetchStatus(url, "GET");
}

function errorMessage(error) {
  return error instanceof Error ? error.message : String(error);
}

async function checkUrl(url) {
  try {
    const status = await resolveStatus(url);
    return { url, status, state: classifyExternalStatus(status) };
  } catch (error) {
    return { url, state: "broken", detail: errorMessage(error) };
  }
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
