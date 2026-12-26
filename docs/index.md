# Project Documentation

This directory contains reference documentation for maintainers and for AI agents working on Veka. Product and author-facing documentation lives in [README.md](../README.md); these files go deeper on architecture, design, quality gates, and writing conventions.

## Files

| File                                     | Content                                                                       |
| ---------------------------------------- | ----------------------------------------------------------------------------- |
| [`architecture.md`](./architecture.md)   | Routes, layouts, component layers, content pipeline, and hosting              |
| [`design-system.md`](./design-system.md) | Tokens, typography, editorial patterns, accessibility, and screenshot rules   |
| [`testing-ci.md`](./testing-ci.md)       | Checks, budgets, hooks, CI jobs, browser quality, and release flow            |
| [`writing-guide.md`](./writing-guide.md) | Note style, frontmatter, categories, tags, linking, and recommended structure |
| `assets/`                                | Desktop preview screenshots referenced by the README                          |

## Reading Order

1. Read [`architecture.md`](./architecture.md) before changing routes, layouts, component grouping, or content processing.
2. Read [`design-system.md`](./design-system.md) before changing UI, tokens, typography, prose styles, or screenshots.
3. Read [`testing-ci.md`](./testing-ci.md) before changing tests, scripts, hooks, or workflows.
4. Read [`writing-guide.md`](./writing-guide.md) before adding or restructuring notes in `src/content/wiki/`.

## Stack

- **Framework**: Astro 7 static site generator, no client UI framework
- **Styling**: Tailwind CSS 4 with semantic tokens in `src/assets/styles/global.css`
- **Content**: Markdown and MDX in `src/content/wiki/`, validated with Zod
- **Search**: Pagefind, indexed at build time
- **Discovery**: RSS, per-tag RSS, sitemap, `llms.txt`, raw Markdown endpoints
- **Runtime**: Bun 1.5.0+ and Node.js 26.13+ (`.nvmrc`)
- **Tests**: Bun test (`bun:test`), Playwright smoke and axe checks, Lighthouse CI

## Quick Start

```bash
bun install
bun run dev
```

Use `bun run build && bun run preview` when testing search, because Pagefind reads the production output. Run `bun run validate` before pushing.

## Documentation Rules

- Keep root [`AGENTS.md`](../AGENTS.md) as the single entry point for agent instructions and link here for detail.
- Keep README user-facing. Put maintainer internals and authoring conventions in this folder.
- Update the matching document in the same change when behavior, tokens, commands, or content rules change.
- Use English, matching the rest of the repository.
