## Development

Use Bun 1.5.0+ with Node.js 26.13+ (pinned in `.nvmrc`). Install dependencies with `bun install`; do not reintroduce npm/pnpm/yarn lockfiles.

When starting the dev server, use background mode:

```
astro dev --background
```

Manage the background server with `astro dev stop`, `astro dev status`, and `astro dev logs`.

Run `bun run validate` before pushing (lint, format, link check, tests, typecheck, and build; all have enforced budgets). Local hooks are managed by hk via `hk.pkl`: pre-commit formats/lints staged files, commit-msg runs Commitlint, and pre-push runs `bun run validate`. CI mirrors these checks in parallel jobs and runs `bun run test:affected` on pull requests and the full `bun run test` suite on merge queue/dev/main pushes. Use `bun run audit:ci` to inspect GitHub Actions waiting/setup/running percentiles.

Browser quality checks: run `bunx playwright install chromium` once locally, then `bun run test:quality` (build + Playwright smoke + axe + Lighthouse CI). CI runs the same checks in the `quality` job and checks external content links weekly via `.github/workflows/external-links.yml`; run `bun run check:external-links` manually when needed. `bun run test:scale` verifies 500–1000 synthetic notes in temporary directories without touching repository content or `dist/`.

## Context pointers

Read these before the matching branch of work:

- **Documentation map** — Start with `docs/index.md` for the maintainer and agent reference set.
- **Product scope** — Read `README.md` (features, configuration, and intentionally out-of-scope items) before adding features or dependencies.
- **Wiki architecture** — Read `docs/architecture.md` before changing routes, layouts, component grouping, or the content pipeline.
- **Design system** — Read `docs/design-system.md` before changing UI, tokens, typography, prose styles, or README screenshots.
- **Content authoring** — Read `docs/writing-guide.md` before adding or reorganizing notes, including style, categories, tags, and frontmatter conventions.
- **Content and wiki behavior** — Read `src/content.config.ts` and `src/lib/wiki/` before changing frontmatter, wiki links, backlinks, navigation, or rendering.
- **Architecture and hosting** — Read `astro.config.mjs`, `src/lib/site-config.ts`, `public/_headers`, and `wrangler.jsonc` before changing build, SEO, or deployment behavior.
- **Testing and CI** — Read `docs/testing-ci.md` before changing tests, checks, budgets, hooks, or workflows; read `hk.pkl` and `.github/workflows/` for the current configuration.
- **Commands** — Read `package.json` for script names and run every script through `bun run <script>`.

Code discovery: graph first via `codebase-memory-mcp` (`search_graph`, `trace_path`, `get_code_snippet`, `check_index_coverage`); fall back to grep/glob for literals, config, and non-code files.

## Conventions

- Use Bun for dependencies and scripts (`bun add`, `bun install`, `bunx --bun <cli>`); keep `bun.lock` as the single lockfile.
- Keep the site static and framework-free on the client. Reuse Astro/Tailwind primitives in `src/components/ui/` and vanilla TypeScript; do not add React/Svelte/Vue islands without explicit approval.
- Use semantic tokens (`bg-primary`, `text-muted-foreground`, `bg-muted`) and `cn()` for conditional classes. Raw colors and manual dark overrides belong only in theme definitions or generated UI primitives.
- For new layout code, prefer `gap-*` over `space-y-*`, and `size-*` when width and height match. Icons come from `@lucide/astro`.
- TypeScript is strict: avoid `any`; keep functions to three arguments or fewer with no flag parameters; name booleans as states; use named constants instead of magic values.
- Follow existing naming: PascalCase `.astro` components, kebab-case `.ts` modules. Comments explain why, never what; delete dead code instead of commenting it out.
- Code, identifiers, comments, and commit messages are in English.

## Testing and completion

- Use `bun:test` in `tests/*.test.mjs`; test behavior and boundary conditions, not implementation details.
- Never weaken a test or check to make CI green: no skips, retries, widened timeouts, or relaxed budgets. Fix the cause.
- Keep changes focused; do not refactor unrelated files or add dependencies without a clear need.
- Before calling work done: run `bun run validate`, run `bun run audit:code` for changed-code checks when relevant, and review `git diff` for accidental changes.

## Git workflow

- Start from an up-to-date `dev` (`git fetch origin`, `git switch dev`, `git pull --ff-only`) and create a topic branch: `feat/<topic>`, `fix/<topic>`, `refactor/<topic>`, `chore/<topic>`, or `test/<topic>`.
- Use Conventional Commits with one logical change per commit; Commitlint validates messages.
- Open feature, fix, and Dependabot pull requests against `dev` and merge them with squash merge. Required checks: `lint`, `typecheck`, `test`, `build`, and `fallow`.
- Release changes with a `dev` → `main` pull request merged with a merge commit so `dev` history remains connected.
- Both branches are protected; `dev` requires linear history and is not auto-deleted.

## Documentation

Full documentation: https://docs.astro.build

Consult these guides before working on related tasks:

- [Adding pages, dynamic routes, or middleware](https://docs.astro.build/en/guides/routing/)
- [Working with Astro components](https://docs.astro.build/en/basics/astro-components/)
- [Using React, Vue, Svelte, or other framework components](https://docs.astro.build/en/guides/framework-components/)
- [Adding or managing content](https://docs.astro.build/en/guides/content-collections/)
- [Adding styles or using Tailwind](https://docs.astro.build/en/guides/styling/)
- [Supporting multiple languages](https://docs.astro.build/en/guides/internationalization/)
