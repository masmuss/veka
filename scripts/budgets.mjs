export const BUDGETS_MS = Object.freeze({
  waiting: 5_000,
  setup: 15_000,
  job: 35_000,
  lint: 1_000,
  format: 1_000,
  links: 5_000,
  fallow: 5_000,
  typecheck: 5_000,
  test: 30_000,
  build: 30_000,
});

export const PR_BUDGETS_MS = Object.freeze({
  p50: 60_000,
  p95: 120_000,
});

export function formatMs(ms) {
  if (ms == null || Number.isNaN(ms)) return "n/a";
  if (ms < 1000) return `${Math.round(ms)}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}
