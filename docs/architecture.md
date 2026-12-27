# Architecture

Veka is a static Astro site with a framework-free client. Markdown and MDX files in `src/content/wiki/` are the source of truth; routes, navigation, backlinks, related notes, tags, feeds, search, and redirects are derived at build time.

## Layers

| Layer          | Location                                                             | Responsibility                                                                                    |
| -------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Routes         | `src/pages/`                                                         | Thin entry points. Static pages, feeds, discovery endpoints, and the dynamic wiki dispatcher.     |
| Layouts        | `src/layouts/`                                                       | `BaseLayout` (HTML shell), `WikiShell` (wiki chrome and mobile drawer), `WikiLayout` (note page). |
| Page templates | `src/components/wiki/page/`                                          | `WikiNotePage`, `WikiCategoryPage`, `WikiRedirectPage`. Invoked by `[...slug].astro`.             |
| Wiki shell     | `src/components/wiki/shell/`, `src/components/shell/SiteLinks.astro` | Header, left and right sidebars, colophon, shared site links.                                     |
| Wiki nav       | `src/components/wiki/nav/`                                           | Navigation tree, breadcrumbs, previous/next pager.                                                |
| Wiki notes     | `src/components/wiki/note/`                                          | Note card, grid, growth-stage badge, compact related/backlink link list.                          |
| Wiki prose     | `src/components/wiki/prose/`                                         | Code copy button, heading anchors, MDX file tree component.                                       |
| Shared UI      | `src/components/ui/`, `src/components/shell/`, etc.                  | Generic primitives, site head, search dialog, SEO components, theme controls.                     |
| Domain logic   | `src/lib/wiki/`                                                      | Content loading, markdown plugins, validation, navigation, links, tags, related notes.            |
| Styles         | `src/assets/styles/global.css`, `prose.css`                          | Semantic tokens and long-form prose typography.                                                   |
| Content        | `src/content/wiki/`                                                  | Notes and folders. Folder structure determines wiki paths and categories.                         |
| Quality gates  | `scripts/`, `e2e/`, `tests/`, `.github/workflows/`                   | Validation budgets, link checks, browser quality, CI.                                             |

Page templates live under `components/wiki/page/` instead of `src/pages/` so Astro does not expose them as routes.

## Dependency Rules

```txt
src/pages -> components/wiki/page, layouts, lib
components/wiki/page -> layouts, components/wiki/{shell,nav,note}, lib
layouts -> components/wiki/{shell,nav,prose}, components/ui, lib
components/wiki/shell -> components/wiki/{nav,note}, components/ui, lib
components/wiki/{nav,note,prose} -> components/ui, lib
components/ui -> no wiki or page code
```

- Routes compose and pass props; they do not contain prose markup or presentation details.
- `src/lib/wiki/` must stay free of UI imports.
- Keep `src/components/ui/` generic. Wiki-specific styling and behavior belong under `src/components/wiki/`.
- `WikiRedirectPage` is intentionally a standalone HTML document: it renders canonical metadata and a meta refresh without the full site shell.

## Routes

| Route                                            | Source                                              | Notes                                                                                                                                       |
| ------------------------------------------------ | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                                              | `src/pages/index.astro`                             | Pinned notes, five most recently updated notes, then sections grouped by top folder.                                                        |
| `/wiki/`                                         | `wiki/[...slug].astro`                              | Root `src/content/wiki/index.md`; special-cased as the wiki hub.                                                                            |
| `/wiki/<note>/`                                  | `wiki/[...slug].astro`                              | Note detail: header, prose, related notes, backlinks, pager.                                                                                |
| `/wiki/<category>/`                              | `wiki/[...slug].astro`                              | Generated for folders with no note at that slug; lists child categories and notes.                                                          |
| `/wiki/<old-path>/`                              | `wiki/[...slug].astro`                              | Static `noindex` redirect generated from `redirectFrom`; excluded from the sitemap.                                                         |
| `/tags/`                                         | `tags/index.astro`                                  | Alphabetical tag index.                                                                                                                     |
| `/tag/<tag>/`                                    | `tag/[tag].astro`                                   | Notes for one tag, newest first, plus a per-tag RSS feed.                                                                                   |
| `/changelog/`                                    | `changelog.astro`                                   | All published notes sorted by `updatedAt`; `New` marks notes where both dates match.                                                        |
| `/all/`                                          | `all.astro`                                         | All-notes index with client-side sorting (title, updated, growth stage) and category/tag filters; usable without JavaScript in title order. |
| `/404.html`                                      | `404.astro`                                         | Minimal not-found page with home, search, and tag actions.                                                                                  |
| `/rss.xml`, `/tag/<tag>/rss.xml`                 | `rss.xml.ts`, `tag/[tag]/rss.xml.ts`                | Site and per-tag feeds.                                                                                                                     |
| `/raw/<note>.md`                                 | `raw/[...slug].md.ts`                               | Raw Markdown source as `text/plain`.                                                                                                        |
| `/llms.txt`, `/robots.txt`, `/sitemap-index.xml` | `llms.txt.ts`, `robots.txt.ts`, sitemap integration | Discovery endpoints. Redirect paths are filtered from the sitemap.                                                                          |

Dynamic paths are built in `src/pages/wiki/[...slug].astro`:

```txt
getStaticPaths
  -> notePaths       (visible entries; index note maps to /wiki/)
  -> categoryPaths   (folders without a note at the same slug)
  -> redirectPaths   (redirectFrom entries that do not collide with reserved paths)
```

## Rendering Flow

```txt
/Wiki note route
  pages/wiki/[...slug].astro
    -> WikiNotePage
      -> WikiLayout
        -> WikiShell (BaseLayout + 3-column grid + mobile drawer)
          -> WikiHeader (breadcrumbs, actions, title, summary, metadata)
          -> prose slot (<article class="custom-prose">)
          -> related notes, backlinks, WikiPager
          -> WikiSidebarRight (TOC + tags) on xl screens
      -> CodeCopy + HeadingAnchors client scripts
```

- `WikiLayout` owns the reading column (`max-w-reading`), TOC extraction, and scroll-spy script.
- `WikiShell` provides the desktop sidebars, sticky surfaces, and accessible mobile navigation drawer.
- Lazy client work stays in small Astro `<script>` blocks or components; there are no React/Svelte/Vue islands.
- Mobile-only UI (nav drawer, collapsed `details` TOC) is part of the same shell; do not duplicate content in separate mobile routes.

## Content Pipeline

`src/content.config.ts` defines the `wiki` collection loaded from `src/content/wiki/**/*.{md,mdx}`. Zod validates frontmatter and normalizes tags, aliases, slugs, and redirects. See [`writing-guide.md`](./writing-guide.md) for the author-facing contract.

`astro.config.mjs` wires markdown processing:

1. `remarkStripContentH1` removes body-level H1 headings; the frontmatter title is the page H1.
2. `remarkMath` and `rehypeKatex` add inline and block math.
3. `remark-wiki-link` with `remarkWikiLinkAnchors` resolves `[[note]]`, `[[note|label]]`, and `[[note#heading]]`.
4. `remarkDefinitionList`, `remarkCustomSyntax` (`==mark==`, `^sup^`, `,,sub,,`), `remarkPele` (build-time Mermaid SVG), and `remarkAlert` add extensions.
5. `rehypeLazyImages`, `rehypeTaskListLabels`, and `rehypeExternalLinks` improve rendered HTML.
6. Shiki highlights code with `github-light-high-contrast` and `github-dark-high-contrast` themes.

`src/lib/wiki/` derives the rest:

| Concern                | Modules                                                                                                                                           |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Content and visibility | `content.ts`, `visibility.ts`, `wiki-files.ts`, `types.ts`                                                                                        |
| Schema and URLs        | `frontmatter.ts`, `slug.ts`, `redirects.ts`, `dates.ts`                                                                                           |
| Links and validation   | `wiki-links.ts`, `wiki-link-resolver.ts`, `link-validation.ts`, `backlinks.ts`                                                                    |
| Navigation             | `nav-tree.ts`, `tree-utils.ts`, `sort-order.ts`, `nav-order.ts`, `nav-order-file.ts`, `navigation.ts`, `categories.ts`, `generate-breadcrumbs.ts` |
| Discovery              | `notes.ts`, `tags.ts`, `get-tags.ts`, `changelog.ts`, `related-notes.ts`, `headings.ts`, `reading-time.ts`                                        |
| Content validation     | `content-validation.ts`, `external-links.ts`                                                                                                      |
| Markdown plugins       | `remark-*.mjs`, `rehype-*.mjs`                                                                                                                    |

Important rules:

- Drafts are filtered out in production but visible in dev (`filterVisibleEntries`). Links from published notes to drafts fail `check:links`.
- Related notes score shared tags at weight 2 and bidirectional wiki links at weight 4, keeping the top 3 with recency as tie-breaker.
- Category labels are humanized from folder segments. `.md` and `.mdx` files at the same path derive their slug from the file path unless `slug` overrides it.
- Manual ordering comes from note `order` frontmatter and the optional `_nav.json` category map, resolved through `sort-order.ts` for the sidebar tree, pager, and category pages. Unknown category paths fail validation.
- `VEKA_CONTENT_DIR` and `VEKA_OUT_DIR` override content and output locations for isolated tests such as `bun run test:scale`.
- Redirects do not override existing notes, categories, or another redirect source; reserved paths are excluded.

## Search, SEO, and Discovery

- **Pagefind** (`astro-pagefind`) indexes the built site. The generated index is not available in `astro dev`; use `bun run build && bun run preview` when testing search. When the index cannot be loaded, the dialog shows an unavailable message instead of an empty result list.
- Note pages emit hidden `data-pagefind-filter` values for their top-level category and tags, and `data-pagefind-meta` title/description values in the head. The search dialog passes category/tag selections to Pagefind, boosts title matches through Pagefind's `ranking.metaWeights.title`, stores the last five queries in `localStorage`, and offers a `?` shortcut reference dialog. Filter options come from the visible wiki collection at build time.
- `src/components/wiki/nav/WikiBreadcrumbs.astro` and `WikiPager` handle orientation; `WikiHeader` adds Edit and History links built from `SITE.repository` and the note's source `filePath` (`src/lib/wiki/repo-links.ts`).
- Wiki links render hover/focus previews from note metadata (`data-wiki-preview-*`, hydrated by `WikiLinkPreview.astro` in vanilla TypeScript). Backlink sections show sentence-level context extracted from each linking note (`src/lib/wiki/backlink-context.ts`).
- `src/components/shell/BaseHead.astro` owns the head: SEO tags, theme script, RSS link, font preloads, and Pagefind metadata.
- `src/lib/seo.ts` normalizes titles (site suffix, 60-character target), descriptions (120-160 characters), canonical URLs, and `BreadcrumbList` data.
- JSON-LD includes `WebSite` for all pages, `Article` for notes, and `BreadcrumbList` for notes and categories.
- Feeds use the same content collection and respect drafts and per-tag pages. `llms.txt` exposes an AI-readable index; `raw/<note>.md` serves Markdown as text.

## Hosting and Security

- Output is static in `dist/`. Cloudflare Pages settings live in `wrangler.jsonc`; `bun run deploy:cloudflare` deploys the current build.
- `public/_headers` adds security headers (CSP, nosniff, frame deny, referrer and permissions policies) and immutable caching for `/_astro/*`.
- `src/lib/site-config.ts` is the single source for site identity, canonical origin, default image, and favicon.
- Fonts are declared in `astro.config.mjs` and preloaded in `BaseHead` to keep font swap from causing layout shift.

## Adding Features

1. Put reusable derivation logic in `src/lib/wiki/` and unit tests in `tests/`.
2. Add or adjust routes in `src/pages/` and page templates in `src/components/wiki/page/`.
3. Keep shell chrome in `shell/`, navigation in `nav/`, note presentation in `note/`, and markdown helpers in `prose/`.
4. Update the relevant document here or in README when behavior, routes, or authoring rules change.
5. Run `bun run validate` and, for UI changes, `bun run test:quality`.
