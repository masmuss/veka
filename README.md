# 🌲 Veka

**The Minimalist Digital Garden & Wiki Starter for Astro.**

Veka is not a competitor to massive documentation frameworks. It is the antithesis. Built specifically for those who want a fast, organic place to take notes — a digital garden or personal wiki — free from rigid routing configuration.

Drop your Markdown files into the folder, and let the system weave them together automatically.

![Astro](https://img.shields.io/badge/Astro-7+-FF7E33?style=flat-square&logo=astro&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-38B2AC?style=flat-square&logo=tailwind-css&logoColor=white)
![Pagefind](https://img.shields.io/badge/Search-Pagefind-blue?style=flat-square)

![Veka Dashboard Preview](./docs/assets/preview-home.png)
![Note Detail Preview](./docs/assets/preview-note.png)
![Note Detail Preview with Sidebar and TOC](./docs/assets/preview-note-2.png)

Production demo available at [demo-veka.khoirul.me](https://demo-veka.khoirul.me) or [wiki.khoirul.me](https://wiki.khoirul.me)

---

## ⚡ Why Veka?

- **Zero-Config Routing:** No need to register navigation in a config file. Create folders as deep as you like (e.g. `src/content/wiki/koding/arsitektur/`), and URLs with sidebar navigation are generated automatically.
- **Ultra-Fast Static Search:** Powered by [Pagefind](https://pagefind.app/). Search is indexed locally during the build process — no third-party services required. Filter results by category or tag, revisit recent searches, prioritize title matches, and press `?` for shortcut help.
- **Zod Schema Validation:** Frontmatter is strictly validated. No more build errors from a missing title or incorrectly formatted date.
- **"Digital Garden" Concept:** Comes with a `growthStage` property (`seedling`, `budding`, `evergreen`) to track the maturity level of each note, contextual backlinks, related notes, an all-notes index with sorting and filters, a changelog, and pinned/recently updated sections on the home page.
- **Minimalist Editorial UI:** Warm stone palette, Spectral headings, Geist body text, Geist Mono metadata, a constrained reading column, flat hairline cards, sticky sidebars with a colophon, and full light/dark themes.
- **Wiki Links:** Use `[[note]]`, `[[note|alias]]`, and `[[note#heading]]` links. Rendered links show hover/focus previews with the note title, description, and growth stage. Unresolved links are highlighted, and `bun run check:links` reports broken links, ambiguous basenames, missing heading anchors, links to drafts, reversed dates, conflicting aliases, and duplicate slugs/titles.
- **Feeds & Discovery:** RSS feed at `/rss.xml`, per-tag feeds at `/tag/<tag>/rss.xml`, tag pages, sitemap, and `llms.txt` for AI discovery.
- **Static Mermaid Diagrams:** Write ` ```mermaid ` fences and get build-time SVG from [Pele](https://pele.run/) with no client JavaScript.
- **Automated Quality Gates:** Playwright smoke tests, axe accessibility checks (light and dark), Lighthouse CI, weekly external link checks, and strict content validation run alongside the unit tests.

---

## 🎨 Design & Pages

Veka is built as a quiet, document-first reading interface: **Spectral** for editorial headings, **Geist** for body copy, and **Geist Mono** for metadata and controls. The warm stone palette, hairline dividers, flat cards, and generous whitespace keep the focus on writing, while light and dark themes share the same semantic tokens.

Layouts adapt from a single reading column to a three-column desktop grid with a sticky wiki index, reading column, and current-page TOC. On mobile, navigation moves into an accessible drawer and the TOC collapses into a compact `+`/`−` panel. Note pages expose copy raw, view source, download, edit-on-GitHub, and history actions, plus related notes, contextual backlinks, and previous/next navigation.

| Route                                            | Purpose                                                                                 |
| ------------------------------------------------ | --------------------------------------------------------------------------------------- |
| `/`                                              | Home: pinned notes, recently updated notes, and category sections                       |
| `/all/`                                          | All-notes index: sort by title, update time, or growth stage; filter by category or tag |
| `/wiki/`                                         | Wiki index note                                                                         |
| `/wiki/<note>/`                                  | Note detail: prose, TOC, metadata, actions, related notes, backlinks, and pager         |
| `/wiki/<category>/`                              | Category page with a subsection index and note grid                                     |
| `/tags/`                                         | Alphabetical tag index                                                                  |
| `/tag/<tag>/`                                    | Tag detail with its own RSS feed                                                        |
| `/changelog/`                                    | Timeline of published notes sorted by recent updates                                    |
| `/404.html`                                      | Minimal not-found page                                                                  |
| `/rss.xml`, `/tag/<tag>/rss.xml`                 | Site and per-tag RSS feeds                                                              |
| `/raw/<note>.md`                                 | Raw note source served as `text/plain`                                                  |
| `/llms.txt`, `/robots.txt`, `/sitemap-index.xml` | Discovery endpoints                                                                     |

More views:

![Changelog timeline preview](./docs/assets/preview-changelog.png)
![Tags index preview](./docs/assets/preview-tags.png)

---

## 🚀 Quick Start (Under 1 Minute)

Run these commands in your terminal to clone the template and start a local server:

```bash
# 1. Clone this repository (or use degit)
bunx degit masmuss/veka my-wiki

# 2. Enter the directory
cd my-wiki

# 3. Install dependencies
bun install

# 4. Start the local server
bun run dev
```

> Requires Bun 1.5.0+ and Node.js 26.13+ (Node is used by Astro CLI, builds, the Astro content mapper, and release tooling; version pinned in `.nvmrc`).

Important Note for Search Features: Pagefind search works by reading the static build output. To test search locally, you must run `bun run build` followed by `bun run preview`.

### Useful scripts

| Command                                 | Description                                                      |
| --------------------------------------- | ---------------------------------------------------------------- |
| `bun run dev`                           | Start the dev server                                             |
| `bun run build`                         | Build the site and Pagefind index                                |
| `bun run preview`                       | Preview the production build                                     |
| `bun run deploy:cloudflare`             | Deploy the current build to Cloudflare Pages via Wrangler        |
| `bun run validate`                      | Run lint, format check, type check, link check, tests, and build |
| `bun run lint` / `bun run format:check` | Code quality checks (Oxlint type-aware / Prettier)               |
| `bun run check`                         | Type-check TS, JS, and Astro files with Bun and the Astro mapper |
| `bun run check:links`                   | Validate wiki links, metadata, aliases, slugs, and anchors       |
| `bun run check:external-links`          | Check external URLs in wiki content (also runs weekly in CI)     |
| `bun run test`                          | Run unit tests with Bun's test runner                            |
| `bun run test:affected`                 | Run only tests reachable from changed files (local diff)         |
| `bun run test:e2e`                      | Run Playwright smoke and axe tests against `dist/`               |
| `bun run test:lighthouse`               | Run Lighthouse CI against `dist/`                                |
| `bun run test:quality`                  | Build once, then run Playwright, axe, and Lighthouse CI          |
| `bun run test:scale`                    | Build 500–1000 synthetic notes in temp dirs and validate content |
| `bun run audit:ci`                      | Audit recent GitHub Actions waiting/setup/running timings        |
| `bun run audit:code`                    | Audit changed code with fallow against `origin/dev`              |

Local git hooks are managed by [hk](https://hk.jdx.dev). `bun install` installs the hooks when `hk` is available: pre-commit formats and lints staged files, commit-msg runs Commitlint, and pre-push runs `bun run validate`. `bun run validate` enforces per-command budgets; CI also enforces setup and job budgets and exits non-zero when any check fails or exceeds its budget.

Browser quality checks require Playwright Chromium once per machine (`bunx playwright install chromium`; CI installs and caches it). `bun run test:quality` runs the browser smoke tests, axe accessibility checks, and Lighthouse CI; the CI `quality` job runs the same flow on pull requests, while `.github/workflows/external-links.yml` checks external links every Monday without blocking pull requests.

`bun run test:scale` defaults to 1000 synthetic notes; pass `--notes 500` to test the lower end. It builds into temporary content/output directories (leaving your normal `dist/` untouched), prints build/Pagefind/page counts and timings, and runs content validation without modifying repository content.

Fallow runs on pull requests in `.github/workflows/fallow.yml`, auditing changed code and posting its findings as a sticky comment.

Zed project settings live in `.zed/settings.json` (workspace TypeScript, Astro language server, and formatter) with dev/check/validate tasks in `.zed/tasks.json`.

## 🧭 Interaction Reference

The Playwright smoke suite exercises these core flows against the built site:

| Flow           | Key elements / locators                                                                  | Expected outcome                                                                                                                                                                         |
| -------------- | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Global search  | `[data-open-search]`, `[data-search-input]`, `[data-search-result]`                      | Dialog opens focused via click or `Cmd/Ctrl+K`, including after client-side navigation; querying `authentication` returns results and the first links to `/wiki/architecture/auth-flow/` |
| Search filters | `[data-search-filter-category]`, `[data-search-filter-tag]`, `[data-search-recent-item]` | Selecting category `Notes` yields no results for `authentication`; `Architecture` + tag `security` returns only `Authentication Flow`; reopening shows the recent `authentication` query |
| Shortcuts      | `[data-open-shortcuts]`, `?`                                                             | Pressing `?` outside a text field opens the keyboard shortcut reference dialog                                                                                                           |
| All notes      | `[data-all-category]`, `[data-all-tag]`, `[data-all-sort]`                               | Filtering `notes` + `security` leaves `Security Best Practices`; sorting reorders by update time or growth stage                                                                         |
| Note actions   | `[data-edit-note]`, `[data-note-history]`                                                | Edit and history links point to the configured repository file path and branch                                                                                                           |
| Link preview   | `a[data-wiki-preview-title]`, `#wiki-link-preview`                                       | Hovering or focusing a wiki link shows its title, description, and growth stage; `Escape` dismisses it                                                                                   |
| Sidebar filter | `[data-nav-filter]`, `[data-nav-note]`, `[data-nav-filter-clear]`                        | Filtering by `security` leaves only `Security Best Practices` visible; clearing restores the tree                                                                                        |
| Note TOC       | `[data-toc]`, heading `id`s                                                              | Clicking `Diagrams` updates the URL to `#diagrams`, scrolls the heading below the sticky header, and highlights the active TOC link                                                      |
| Copy code      | `.code-copy-button`                                                                      | Clicking toggles `Copy` → `Copied` and sets `data-copied="true"`                                                                                                                         |
| Theme toggle   | `#theme-toggle`, `html.dark`                                                             | Toggles light/dark, updates `aria-pressed`, and persists the choice in `localStorage`                                                                                                    |

Browser tests live in `e2e/smoke.e2e.ts` and `e2e/accessibility.e2e.ts`.

## 📝 How to Write Notes

All your notes live in the `src/content/wiki/` directory. Feel free to create new sub-directories. Every `.md` or `.mdx` file must include the following frontmatter:

```plaintext
---
title: "Your Note Title"
description: "Brief description for SEO and search snippets."
createdAt: 2026-07-05
updatedAt: 2026-07-05
tags: ["concept", "idea"]
isPinned: false
growthStage: "seedling" # Options: seedling | budding | evergreen
draft: false # true hides the note from production output
aliases: ["alt-name"] # optional alternative targets for wiki links
slug: "custom/url-path" # optional URL override under /wiki/
redirectFrom: ["old-path"] # optional old wiki paths that redirect here
---

Write your thoughts here using Markdown...
```

`draft: true` hides a note from the production build: navigation, homepage sections, tags, backlinks, RSS, `llms.txt`, and static routes. Drafts remain visible in `bun run dev` so you can preview them. Links from published notes to drafts fail `bun run check:links`.

`aliases` adds alternative names accepted by `[[wiki links]]`, for example `[[alt-name]]` resolves to the canonical note. Aliases are link targets only—they do not create redirect routes. Heading links like `[[note#Setup Steps]]` are checked against the target note's headings (code block headings are ignored).

`slug` overrides the note's public URL under `/wiki/` without changing its file path or its identity in `[[wiki links]]`. `redirectFrom` lists old wiki paths (with or without `/wiki/` and trailing slashes) that should build a static `noindex` redirect page to the note; redirect pages are excluded from the sitemap.

Notes with shared tags or wiki links appear as related notes below the article, and `/changelog/` lists published notes sorted by `updatedAt`.

The frontmatter `title` renders as the page's only H1; top-level `#` headings in the note body are ignored.

For writing style, growth-stage guidance, category and tag conventions, linking patterns, and recommended note structure, read [`docs/writing-guide.md`](./docs/writing-guide.md). Maintainer and agent references live in [`docs/index.md`](./docs/index.md).

## 🏗️ Project Structure

```plaintext
├── src/
│   ├── components/          # Header, search, ThemeToggle, SEO, wiki components
│   │   ├── shell/           # Site-wide head, theme, and site links
│   │   ├── search/          # Command-palette search dialog and shortcut reference
│   │   ├── seo/             # Meta, Open Graph, and JSON-LD
│   │   ├── ui/              # Shared UI primitives
│   │   └── wiki/            # Wiki UI grouped by role
│   │       ├── page/        # Route-level templates: note, category, redirect
│   │       ├── shell/       # Header, sidebars, and colophon
│   │       ├── nav/         # Nav tree, breadcrumbs, and pager
│   │       ├── note/        # Note cards, grid, and growth badges
│   │       └── prose/       # Copy code, heading anchors, and file tree
│   ├── content/
│   │   └── wiki/            # Your markdown files and folders
│   ├── content.config.ts    # Zod schema validation
│   ├── layouts/
│   │   ├── BaseLayout.astro # HTML shell, delegates head to BaseHead
│   │   └── WikiLayout.astro # 3-column grid (nav, reading column, TOC)
│   ├── lib/
│   │   ├── wiki/            # Wiki links, backlinks, related notes, remark plugins
│   │   ├── seo.ts           # Title/description normalization & canonical URL
│   │   └── site-config.ts   # Site-wide configuration (name, URL, OG image, etc.)
│   └── pages/
│       ├── index.astro      # Dashboard / Home
│       ├── all.astro        # All-notes index with filters and sorting
│       ├── changelog.astro  # Timeline of recently updated notes
│       ├── 404.astro        # Minimal not-found page
│       ├── rss.xml.ts       # Site RSS feed
│       ├── llms.txt.ts      # AI-readable note index
│       ├── robots.txt.ts    # Generated from SITE.url
│       ├── tags/            # Alphabetical tag index
│       ├── tag/[tag].astro  # Tag detail page
│       ├── tag/[tag]/rss.xml.ts # Per-tag RSS feed
│       ├── raw/[...slug].md.ts # Raw note source endpoint
│       └── wiki/[...slug].astro # Dynamic note/category/redirect routing
├── docs/
│   ├── assets/              # README preview screenshots
│   ├── index.md             # Documentation map for maintainers and agents
│   ├── architecture.md      # Routes, layouts, component layers, content pipeline
│   ├── design-system.md     # Tokens, typography, patterns, accessibility
│   ├── testing-ci.md        # Checks, budgets, hooks, CI, and release flow
│   └── writing-guide.md     # Note style, frontmatter, categories, tags
├── e2e/                     # Playwright smoke and axe accessibility tests
├── scripts/                 # Wiki check, CI budget, validation, and quality scripts
├── tests/                   # Unit tests (bun:test)
├── public/_headers          # Security and cache headers for static hosts
├── lighthouserc.json        # Lighthouse CI assertions and report settings
├── playwright.config.ts     # Playwright browser test configuration
└── astro.config.mjs
```

## ⚙️ Configuration

Edit `src/lib/site-config.ts` to customize your site identity. All fields are used for SEO meta tags, Open Graph, and JSON-LD structured data.

```ts
export const SITE = {
  name: "Veka", // Site name (used in <title> suffix & og:site_name)
  title: "Veka", // Default page title
  description: "Minimalist Digital Garden", // Fallback meta description
  author: "Veka", // JSON-LD author
  url: "https://your-domain.com", // Canonical base URL (also used by sitemap & robots.txt)
  image: "/og-image.png", // Default Open Graph image
  favicon: "/favicon.svg", // Favicon path
  repository: {
    url: "https://github.com/masmuss/veka", // Source repository for Edit and History links
    branch: "main", // Base branch for edit and commit-history URLs
  },
};
```

Set `repository.url` to your GitHub repository to enable the per-note Edit and History actions. Leave `url` empty to hide those links.

Design tokens live in `src/assets/styles/global.css`, and prose typography lives in `src/assets/styles/prose.css`.

SEO features (auto-generated per page):

- `<title>` normalization — appends `" | Veka"` if not present, truncates at 60 chars
- Description normalization — enforces 120–160 character range
- Open Graph tags (`og:title`, `og:description`, `og:image`, `og:type`, `og:url`, `og:site_name`)
- Twitter Card tags (`twitter:card`, `twitter:title`, `twitter:description`, `twitter:image`)
- Canonical URL — strips hash and normalizes trailing slashes to match `trailingSlash: "always"`
- JSON-LD structured data — `WebSite` for all pages, `Article` for wiki notes (with `datePublished`, `dateModified`, `keywords`), and `BreadcrumbList` for notes and categories
- Article metadata — `article:published_time`, `article:modified_time`, `article:tag` for wiki pages

## 🌍 Deployment

Veka is configured as a Static Site Generator (SSG) by default. Deployment is seamless on platforms like Vercel, Netlify, or Cloudflare Pages.
Make sure your build command on the target platform is set to: `bun run build`
This command will automatically run `astro build` and trigger the pagefind integration to build the search index.

Cloudflare Pages project settings live in `wrangler.jsonc` (`veka-9tg`, output `./dist`). After building and authenticating Wrangler, deploy with `bun run deploy:cloudflare`.

`public/_headers` adds baseline security headers and long-lived caching for `/_astro/*` on Cloudflare Pages and Netlify. If you deploy to Vercel, configure the equivalent headers there.

## 🚫 Intentionally Out of Scope

Veka focuses on being a small, fast digital garden wiki. These features are intentionally out of scope unless there is clear demand:

- Dynamic OG images — Veka uses the static `public/og-image.png` configured in `site-config.ts`
- Svelte islands for graph/filter UI — Veka stays framework-free on the client
- Vitest — unit tests use Bun's built-in test runner (`bun:test`), including `bun run test:affected`
- Alias redirect routes — `aliases` only resolves `[[wiki links]]`, not separate URLs; use `redirectFrom` for old page paths
