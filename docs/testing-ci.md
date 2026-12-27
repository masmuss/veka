# Testing and CI

## Prerequisites

- Bun 1.5.0+ and Node.js 26.13+ (pinned in `.nvmrc`).
- Install dependencies with `bun install`; `bun.lock` is the single lockfile.
- Install Playwright Chromium once per machine with `bunx playwright install chromium` before running browser checks.
- Run scripts through `bun run <script>`; do not introduce npm, pnpm, or yarn lockfiles.

## Command Reference

| Command                        | What it checks                                                                         |
| ------------------------------ | -------------------------------------------------------------------------------------- |
| `bun run dev`                  | Local dev server; drafts are visible, Pagefind search is unavailable.                  |
| `bun run build`                | Static build into `dist/` plus Pagefind index.                                         |
| `bun run preview`              | Serve the production build; required for testing search.                               |
| `bun run validate`             | Type-aware lint, format check, wiki link/content checks, unit tests, typecheck, build. |
| `bun run lint`                 | Type-aware lint only.                                                                  |
| `bun run format:check`         | Prettier check only. `bun fmt --no-script` fixes formatting.                           |
| `bun run check`                | Astro sync + TypeScript/Astro check.                                                   |
| `bun run check:links`          | Wiki links, aliases, slugs, redirects, headings, duplicate titles/basenames.           |
| `bun run check:external-links` | Checks external URLs found in wiki content.                                            |
| `bun run test`                 | Unit tests with Bun's test runner (`bun:test`), isolated and randomized.               |
| `bun run test:affected`        | Runs unit tests reachable from changed files (used on pull requests).                  |
| `bun run test:e2e`             | Playwright smoke and axe tests against `dist/`.                                        |
| `bun run test:lighthouse`      | Lighthouse CI against `dist/` with assertions in `lighthouserc.json`.                  |
| `bun run test:quality`         | Build, then Playwright smoke/axe and Lighthouse CI.                                    |
| `bun run test:scale`           | Builds 500-1000 synthetic notes in temp dirs and validates content.                    |
| `bun run audit:ci`             | Reports recent GitHub Actions waiting/setup/running timings.                           |
| `bun run audit:code`           | Fallow audit of changed code against `origin/dev`.                                     |

## What `validate` Runs

`scripts/validate.mjs` runs these checks sequentially, each with an enforced time budget from `scripts/budgets.mjs`:

| Check       | Budget | Notes                                               |
| ----------- | ------ | --------------------------------------------------- |
| `lint`      | 1s     | `bun lint --no-script --type-aware`                 |
| `format`    | 1s     | `bun fmt --check --no-script`                       |
| `links`     | 5s     | `scripts/check-wiki-links.mjs`                      |
| `test`      | 30s    | `bun test --isolate=modules --randomize`            |
| `typecheck` | 5s     | Astro sync + `bun check ... -p tsconfig.check.json` |
| `build`     | 30s    | Astro build                                         |

`bun run validate --only lint,format,links` and `--verbose` are available for targeted runs. A check fails if its command exits non-zero or exceeds its budget. Do not raise budgets or weaken checks to make a failure disappear; fix the cause.

Additional job budgets in `scripts/budgets.mjs`:

- `waiting`: 5s, `setup`: 15s, `job`: 35s
- PR timing targets: p50 60s, p95 120s

## Test Layout

- `tests/*.test.mjs` use `bun:test`. Each area has its own file (`backlinks`, `categories`, `content-validation`, `link-validation`, `remark-*`, `seo`, `tags`, etc.).
- `e2e/smoke.e2e.ts` covers:
  - home renders without runtime errors
  - Pagefind search finds `Authentication Flow`
  - search dialog opens after client-side navigation via click and keyboard shortcut
  - search filters combine category and tag, recent searches replay, and `?` opens shortcut help
  - all-notes index filters by category/tag and sorts by update time and growth stage
  - note actions link to the repository and wiki links show hover/focus previews and contextual backlinks
  - desktop sidebar filter narrows notes and clears
  - theme toggle persists across reload
  - copy code writes to clipboard and toggles label
  - mobile drawer opens, traps focus, closes with Escape, restores focus
  - TOC links navigate on desktop and mobile
- `e2e/accessibility.e2e.ts` runs axe (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`) on `/`, note, category, changelog, tags, `/404.html`, and the note in dark mode.
- `playwright.config.ts` starts `scripts/serve-dist.mjs` as the web server; run `bun run build` first (or use `bun run test:quality`).
- `scripts/test-lighthouse.mjs` runs the Lighthouse CI assertion set in `lighthouserc.json`: desktop preset on `/` and `/wiki/notes/markdown-kitchen-sink/`; performance >= 0.95, accessibility = 1, best-practices >= 0.95, SEO = 1.
- `scripts/scale-test.mjs` uses `VEKA_CONTENT_DIR` and `VEKA_OUT_DIR` to test synthetic content without touching repository content or `dist/`.

Testing rules:

- Test behavior and boundaries, not implementation details.
- Never add skips, retries, or widened timeouts to make CI green.
- Add new user-facing pages to the axe list and cover key interactions in smoke tests with stable data attributes.
- Keep unit tests in `tests/` and browser tests in `e2e/`.

## Hooks and Commits

Local hooks use hk (`hk.pkl`) and are installed by `bun install` when `hk` is available:

- **pre-commit**: format and type-aware lint staged files (`bun fmt --no-script`, `bun lint --no-script --type-aware`).
- **commit-msg**: Commitlint with Conventional Commits. Keep the subject conventional and body lines at 100 characters or fewer.
- **pre-push**: `bun run validate`.

Use one logical change per commit. Branch from `dev` with a topic branch such as `feat/<topic>`, `fix/<topic>`, `refactor/<topic>`, `chore/<topic>`, or `test/<topic>`. Open PRs against `dev` and squash merge; promote `dev` to `main` with a merge commit.

## CI Workflows

`.github/workflows/ci.yml` runs on pull requests, pushes to `dev`/`main`, and the merge queue:

| Job         | What it does                                                                                    |
| ----------- | ----------------------------------------------------------------------------------------------- |
| `lint`      | Lint, format, and wiki link checks with setup/job budgets.                                      |
| `typecheck` | Astro sync + typecheck with budgets.                                                            |
| `test`      | On PRs: `test:affected`; otherwise full unit suite.                                             |
| `build`     | Astro build with budgets.                                                                       |
| `quality`   | `bun run test:quality`: build, Playwright smoke/axe, Lighthouse CI; uploads reports on failure. |
| `release`   | On `main` only, after all other jobs pass: `semantic-release`.                                  |

The `node_modules` cache is keyed by the exact `bun.lock` hash without fallback restore keys. Lockfile changes therefore start from a clean `bun install --frozen-lockfile` instead of layering new packages over a stale `node_modules` layout.

`.github/workflows/fallow.yml` runs `fallow audit` on pull requests and merge queue and comments findings. `.github/workflows/external-links.yml` runs every Monday at 06:00 UTC (and manually via workflow dispatch) to run `bun run check:external-links`.

## Release Flow

- `semantic-release` publishes from `main` using Conventional Commits.
- `dev` history stays connected through the `dev` -> `main` merge commit.
- Do not push experiment branches or release changes until the user explicitly approves.

## Completion Checklist

Before calling work done:

1. Run `bun run validate` and review any budget or content errors.
2. For changed code, run `bun run audit:code` when relevant.
3. For UI or interaction changes, run `bun run test:quality` and inspect light/dark and mobile layouts.
4. Run `bun run check:links` after adding or renaming notes.
5. Review `git diff` for accidental changes, generated files, and leftover dev tooling.
