#!/usr/bin/env bun
import { spawnSync } from "node:child_process";
import { BUDGETS_MS, PR_BUDGETS_MS, formatMs } from "./budgets.mjs";

const DEFAULT_LIMIT = 150;
const DEFAULT_RATE_PER_MINUTE = 0.008;
const SETUP_STEP_PATTERN =
  /^(Set up job|Checkout|Setup Bun|Setup Node|Setup pnpm|Restore|Install|Record|Warm|Sync|Enforce setup|Post |Complete job)/i;

function parseArgs(argv) {
  const options = {
    limit: DEFAULT_LIMIT,
    event: null,
    branch: null,
    since: null,
    workflow: "ci.yml",
    json: false,
    rate: DEFAULT_RATE_PER_MINUTE,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--json") options.json = true;
    else if (arg === "--help" || arg === "-h") options.help = true;
    else if (arg === "--event") options.event = argv[++index];
    else if (arg.startsWith("--event=")) options.event = arg.slice(8);
    else if (arg === "--branch") options.branch = argv[++index];
    else if (arg.startsWith("--branch=")) options.branch = arg.slice(9);
    else if (arg === "--since") options.since = argv[++index];
    else if (arg.startsWith("--since=")) options.since = arg.slice(8);
    else if (arg === "--workflow") options.workflow = argv[++index];
    else if (arg.startsWith("--workflow=")) options.workflow = arg.slice(11);
    else if (arg === "--limit") options.limit = Number(argv[++index]);
    else if (arg.startsWith("--limit=")) options.limit = Number(arg.slice(8));
    else if (arg === "--rate") options.rate = Number(argv[++index]);
    else if (arg.startsWith("--rate=")) options.rate = Number(arg.slice(7));
    else throw new Error(`Unknown argument: ${arg}`);
  }
  if (!Number.isInteger(options.limit) || options.limit <= 0) {
    throw new Error("--limit must be a positive integer");
  }
  if (!Number.isFinite(options.rate) || options.rate < 0) {
    throw new Error("--rate must be a non-negative number");
  }
  return options;
}

function printUsage() {
  console.log(`Usage: bun scripts/audit-ci.mjs [options]

Options:
  --limit <n>       Number of latest workflow runs to audit (default: ${DEFAULT_LIMIT})
  --event <name>    Filter runs by event (pull_request, push, merge_group)
  --branch <name>   Filter runs by head branch
  --since <iso>     Only include runs created at or after this timestamp
  --workflow <file> Workflow file/id (default: ci.yml)
  --rate <usd>      Nominal USD per runner minute (default: ${DEFAULT_RATE_PER_MINUTE})
  --json            Print machine-readable JSON only
  --help            Show this help`);
}

function gh(args) {
  const result = spawnSync("gh", args, { encoding: "utf8" });
  if (result.status !== 0) {
    throw new Error(
      `gh ${args.join(" ")} failed: ${(result.stderr || "").trim()}`,
    );
  }
  return result.stdout.trim();
}

function percentile(values, p) {
  if (values.length === 0) return null;
  const sorted = values.toSorted((a, b) => a - b);
  const index = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil((p / 100) * sorted.length) - 1),
  );
  return sorted[index];
}

function summarize(values) {
  return {
    count: values.length,
    p50: percentile(values, 50),
    p95: percentile(values, 95),
    max: values.length > 0 ? Math.max(...values) : null,
  };
}

function timeMs(value) {
  if (!value) return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function isValidNumber(value) {
  return value != null && Number.isFinite(value);
}

function findMainStep(job) {
  const steps = Array.isArray(job.steps) ? job.steps : [];
  return steps.find((step) => {
    if (!step.started_at || SETUP_STEP_PATTERN.test(step.name || "")) {
      return false;
    }
    return true;
  });
}

async function fetchJson(url, token) {
  const response = await fetch(url, {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "User-Agent": "vekawiki-ci-audit",
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(
      `GitHub API ${response.status} for ${url}: ${body.slice(0, 300)}`,
    );
  }
  return response.json();
}

function formatBucket(summary) {
  if (!summary || summary.count === 0) return "n/a (n=0)";
  return `${formatMs(summary.p50)} / ${formatMs(summary.p95)} (n=${summary.count})`;
}

function buildJobRow(run, job, runCreated) {
  const started = timeMs(job.started_at);
  const completed = timeMs(job.completed_at);
  const mainStep = findMainStep(job);
  const mainStarted = mainStep ? timeMs(mainStep.started_at) : null;
  const waitingMs =
    runCreated != null && started != null
      ? Math.max(0, started - runCreated)
      : null;
  const setupMs =
    started != null && mainStarted != null
      ? Math.max(0, mainStarted - started)
      : null;
  const runningMs =
    completed != null && mainStarted != null
      ? Math.max(0, completed - mainStarted)
      : null;
  const jobMs =
    started != null && completed != null
      ? Math.max(0, completed - started)
      : null;
  return {
    runId: run.id,
    runEvent: run.event,
    headBranch: run.head_branch,
    runCreatedAt: run.created_at,
    name: job.name,
    status: job.status,
    conclusion: job.conclusion,
    startedAt: job.started_at,
    completedAt: job.completed_at,
    waitingMs,
    setupMs,
    runningMs,
    jobMs,
  };
}

function buildWalkthroughRun(run, jobsData) {
  const runCreated = timeMs(run.created_at);
  const jobs = (jobsData.jobs || [])
    .filter(
      (job) =>
        job.started_at && job.completed_at && job.conclusion !== "skipped",
    )
    .map((job) => buildJobRow(run, job, runCreated));
  const completionTimes = jobs
    .map((job) => timeMs(job.completedAt))
    .filter(isValidNumber);
  const lastCompleted = completionTimes.length
    ? Math.max(...completionTimes)
    : runCreated;
  const wallMs =
    runCreated != null && lastCompleted != null
      ? Math.max(0, lastCompleted - runCreated)
      : null;
  return {
    id: run.id,
    event: run.event,
    headBranch: run.head_branch,
    conclusion: run.conclusion,
    createdAt: run.created_at,
    wallMs,
    jobs,
  };
}

async function fetchRuns(apiBase, options, token) {
  const perPage = Math.min(100, options.limit);
  const baseUrl = `${apiBase}/actions/workflows/${encodeURIComponent(options.workflow)}/runs`;
  const first = await fetchJson(`${baseUrl}?per_page=${perPage}&page=1`, token);
  const firstRuns = first.workflow_runs || [];
  const totalCount = Number.isInteger(first.total_count)
    ? first.total_count
    : firstRuns.length;
  const pagesNeeded = Math.ceil(Math.min(totalCount, options.limit) / perPage);
  if (pagesNeeded <= 1 || firstRuns.length < perPage) return firstRuns;

  const remainingPages = [];
  for (let page = 2; page <= pagesNeeded; page += 1) {
    remainingPages.push(
      fetchJson(`${baseUrl}?per_page=${perPage}&page=${page}`, token),
    );
  }
  const remaining = await Promise.all(remainingPages);
  return [
    ...firstRuns,
    ...remaining.flatMap((data) => data.workflow_runs || []),
  ].slice(0, options.limit);
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    printUsage();
    return;
  }

  const token = gh(["auth", "token"]);
  const repo = gh([
    "repo",
    "view",
    "--json",
    "nameWithOwner",
    "--jq",
    ".nameWithOwner",
  ]);
  const apiBase = `https://api.github.com/repos/${repo}`;

  let runs = await fetchRuns(apiBase, options, token);
  if (options.event) {
    runs = runs.filter((run) => run.event === options.event);
  }
  if (options.branch) {
    const branch = options.branch.replace(/^refs\/heads\//, "");
    runs = runs.filter(
      (run) => run.head_branch === branch || run.head_branch === options.branch,
    );
  }
  const sinceOption = options.since;
  if (sinceOption) {
    const sinceMs = timeMs(sinceOption);
    if (sinceMs == null) {
      throw new Error(`Invalid --since timestamp: ${String(sinceOption)}`);
    }
    runs = runs.filter((run) => (timeMs(run.created_at) ?? 0) >= sinceMs);
  }

  const jobsByRun = await Promise.all(
    runs.map(async (run) => {
      const data = await fetchJson(
        `${apiBase}/actions/runs/${run.id}/jobs?per_page=100&filter=latest`,
        token,
      );
      return { run, data };
    }),
  );
  const walkthrough = jobsByRun.map(({ run, data }) =>
    buildWalkthroughRun(run, data),
  );
  const jobRows = walkthrough.flatMap((run) => run.jobs);

  const waitingValues = jobRows
    .map((job) => job.waitingMs)
    .filter(isValidNumber);
  const setupValues = jobRows.map((job) => job.setupMs).filter(isValidNumber);
  const runningValues = jobRows
    .map((job) => job.runningMs)
    .filter(isValidNumber);
  const jobValues = jobRows.map((job) => job.jobMs).filter(isValidNumber);
  const walls = walkthrough.map((run) => run.wallMs).filter(isValidNumber);
  const prWalls = walkthrough
    .filter((run) => run.event === "pull_request")
    .map((run) => run.wallMs)
    .filter(isValidNumber);

  const totalJobMs = jobValues.reduce((sum, value) => sum + value, 0);
  const totalJobMinutes = totalJobMs / 60000;
  const nominalCostUsd = totalJobMinutes * options.rate;
  const summary = {
    repo,
    workflow: options.workflow,
    filters: {
      limit: options.limit,
      event: options.event,
      branch: options.branch,
      since: options.since,
    },
    runs: walkthrough.length,
    jobs: jobRows.length,
    bucketsMs: {
      waiting: summarize(waitingValues),
      setup: summarize(setupValues),
      running: summarize(runningValues),
      job: summarize(jobValues),
    },
    runWallMs: summarize(walls),
    pullRequestWallMs: summarize(prWalls),
    budgetViolations: {
      waitingOver5s: waitingValues.filter(
        (value) => value >= BUDGETS_MS.waiting,
      ).length,
      setupOver15s: setupValues.filter((value) => value >= BUDGETS_MS.setup)
        .length,
      jobOver35s: jobValues.filter((value) => value >= BUDGETS_MS.job).length,
      prP50Over60s:
        prWalls.length > 0 && percentile(prWalls, 50) >= PR_BUDGETS_MS.p50,
      prP95Over120s:
        prWalls.length > 0 && percentile(prWalls, 95) >= PR_BUDGETS_MS.p95,
    },
    totalJobMs,
    totalJobMinutes,
    averageJobMinutesPerRun:
      walkthrough.length > 0 ? totalJobMinutes / walkthrough.length : 0,
    nominalCostUsd,
    nominalRatePerMinute: options.rate,
    billingNote:
      "GitHub-hosted standard runners are free for public repositories; nominal cost uses the configured per-minute rate.",
    walkthrough,
  };

  if (options.json) {
    console.log(JSON.stringify(summary, null, 2));
    return;
  }

  const eventLabel = options.event ? `; event=${String(options.event)}` : "";
  const sinceLabel = sinceOption ? `; since=${String(sinceOption)}` : "";
  console.log(`CI audit for ${repo} (${options.workflow})`);
  console.log(
    `Runs: ${runs.length.toString()}; jobs: ${jobRows.length.toString()}${eventLabel}${sinceLabel}`,
  );
  console.log(
    `Buckets p50 / p95: waiting ${formatBucket(summary.bucketsMs.waiting)}; setup ${formatBucket(summary.bucketsMs.setup)}; running ${formatBucket(summary.bucketsMs.running)}; job total ${formatBucket(summary.bucketsMs.job)}`,
  );
  console.log(
    `Run wall p50 / p95: ${formatMs(summary.runWallMs.p50)} / ${formatMs(summary.runWallMs.p95)} (n=${summary.runWallMs.count})`,
  );
  console.log(
    `PR run wall p50 / p95: ${formatMs(summary.pullRequestWallMs.p50)} / ${formatMs(summary.pullRequestWallMs.p95)} (n=${summary.pullRequestWallMs.count})`,
  );
  console.log(
    `Budget violations: waiting>=${formatMs(BUDGETS_MS.waiting)} ${summary.budgetViolations.waitingOver5s}; setup>=${formatMs(BUDGETS_MS.setup)} ${summary.budgetViolations.setupOver15s}; job>=${formatMs(BUDGETS_MS.job)} ${summary.budgetViolations.jobOver35s}; PR p50>=${formatMs(PR_BUDGETS_MS.p50)} ${summary.budgetViolations.prP50Over60s}; PR p95>=${formatMs(PR_BUDGETS_MS.p95)} ${summary.budgetViolations.prP95Over120s}`,
  );
  console.log(
    `Total job time: ${totalJobMinutes.toFixed(2)} min across ${runs.length.toString()} run(s); avg ${summary.averageJobMinutesPerRun.toFixed(2)} min/run; nominal $${nominalCostUsd.toFixed(4)} at $${options.rate.toString()}/min (public repo billed $0)`,
  );
  for (const run of walkthrough.slice(0, 15)) {
    const jobSummary = run.jobs
      .map(
        (job) =>
          `${job.name}=${formatMs(job.waitingMs)}/${formatMs(job.setupMs)}/${formatMs(job.runningMs)}`,
      )
      .join(" ");
    console.log(
      `  #${run.id.toString()} ${run.event} ${run.headBranch} ${run.conclusion} wall=${formatMs(run.wallMs)} ${jobSummary}`,
    );
  }
}

main().catch((error) => {
  console.error(`[audit-ci] ${error.message}`);
  process.exit(1);
});
