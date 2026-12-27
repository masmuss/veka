# Design System

Veka's visual direction is a quiet, document-first editorial garden. Warm stone paper, hairlines, flat surfaces, serif headings, and mono metadata carry the interface; color and ornament are restrained. Every new screen should feel like part of the same publication, not a separate dashboard.

## Typography

Fonts are declared in `astro.config.mjs` via Astro's font provider and preloaded in `BaseHead.astro`.

| Role                   | Family         | CSS variable                      | Usage                                                      |
| ---------------------- | -------------- | --------------------------------- | ---------------------------------------------------------- |
| Headings and pull copy | **Spectral**   | `--font-heading` (`--font-serif`) | H1-H3, card titles, blockquotes, editorial headings        |
| Body and UI            | **Geist**      | `--font-sans`                     | Body copy, descriptions, pro-action labels                 |
| Metadata and controls  | **Geist Mono** | `--font-mono`                     | Overlines, dates, tags, counts, breadcrumbs, small actions |

Patterns:

- Page overline: `font-mono text-meta font-medium uppercase tracking-label text-muted-foreground`.
- Page H1: `text-4xl font-bold leading-[1.05] tracking-[-0.035em] text-balance md:text-5xl`.
- Page intro: `max-w-xl text-base leading-relaxed text-muted-foreground md:text-lg`.
- Meta row: mono `11px` uppercase `tracking-[0.12em]`, separated by `/` with `aria-hidden` separators and `text-muted-foreground/40`.
- Section label: mono `11px` uppercase `tracking-[0.18em] text-muted-foreground`.
- Reading prose: `prose.css`, `0.95rem` mobile and `1rem` desktop with `1.75` line height.

Do not add another font family or load a third-party font directly in a component. Keep font preloads in `BaseHead` so typography changes do not introduce CLS.

Editorial scale tokens live in `global.css`: `text-micro` (10px), `text-meta` (11px), `text-nav` (13px), `leading-display`, tracking tokens (`tracking-compact`, `tracking-badge`, `tracking-breadcrumb`, `tracking-meta`, `tracking-eyebrow`, `tracking-nav`, `tracking-label`, `tracking-display`), and `max-w-reading` (44rem). Layout utilities `wiki-shell-grid`, `wiki-shell-grid-wide`, `wiki-changelog-row`, `wiki-sticky-rail`, and the mobile TOC/drawer helpers keep repeated dimensions tokenized instead of using one-off arbitrary values.

`src/lib/utils.ts` extends `tailwind-merge` with the custom `text-micro`, `text-meta`, and `text-nav` tokens. Keep that list in sync when adding another custom font-size token; without it, `cn()` treats the class as a text color and can drop a real color utility.

## Color Tokens

The palette lives in `src/assets/styles/global.css` as semantic custom properties with light and dark values. Components consume semantic utilities (`bg-background`, `text-foreground`, `text-muted-foreground`, `border-border`, `bg-card`, `text-accent`), not raw hex values.

| Token                | Light     | Dark      | Purpose                                       |
| -------------------- | --------- | --------- | --------------------------------------------- |
| `--background`       | `#f8f5f0` | `#161514` | Warm paper base                               |
| `--foreground`       | `#1a1a18` | `#e8e4dc` | Primary text                                  |
| `--card`             | `#efebe4` | `#1e1d1a` | Flat card and sidebar surface                 |
| `--muted`            | `#ede9e2` | `#252320` | Subtle surfaces, code backgrounds, chips      |
| `--muted-foreground` | `#6b665e` | `#a19c93` | Secondary text and metadata                   |
| `--primary`          | `#2c3e4f` | `#74889c` | Strong actions and note accents               |
| `--accent`           | `#7d6041` | `#b08a63` | Warm accent for links, hover, editorial rules |
| `--border`           | `#d6d0c6` | `#2e2b26` | Hairline borders and dividers                 |
| `--destructive`      | `#b84236` | `#d65a4e` | Caution, unresolved links, destructive states |
| `--success`          | `#3f6b4a` | `#7fb08a` | Tip callouts and success states               |
| `--important`        | `#6b4f8a` | `#b39ad4` | Important callouts                            |

Rules:

- Raw colors belong only in theme definitions (`global.css`), generated UI primitives, or unavoidable syntax/markdown SVG overrides.
- Use existing tokens; do not add manual `dark:` color overrides in components.
- Accent is for links, selected hover states, and small editorial rules (`h2::after` in prose), not large fills.
- Contrast is checked in both themes with axe. Keep the existing contrast fixes intact: light `--destructive` is `#b84236`, dark `--primary` is `#74889c`, and code blocks use Shiki high-contrast themes.
- Callout colors map to semantic tokens: note -> primary, tip -> success, important -> important, warning -> accent, caution -> destructive.

## Layout

| Surface               | Width / grid                                                                                         | Notes                                                                                                                                               |
| --------------------- | ---------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Wiki shell            | `wiki-frame` (max `100rem`, fluid padding), `lg:wiki-shell-grid`, optional `xl:wiki-shell-grid-wide` | Centered frame stays bounded on ultrawide; left rail is `clamp(256px, 18vw, 300px)`. Sidebars hidden below `lg`/`xl`; mobile nav opens in a drawer. |
| Reading column        | `max-w-reading`                                                                                      | Constrained line length for prose and note header.                                                                                                  |
| Home, changelog, tags | `max-w-5xl` or `max-w-3xl` with `px-5 sm:px-8`                                                       | Full-width desktop captures show generous margins.                                                                                                  |
| Sticky sidebars       | `top-24 max-h-[calc(100vh-12rem)] overflow-y-auto`                                                   | Prevents sticky surfaces from overlapping the header near page bottom.                                                                              |
| Mobile drawer         | `w-72 max-w-[80vw]` with overlay, focus trap, Escape close                                           | Uses `inert` when closed and `data-mobile-nav` when open.                                                                                           |
| Mobile TOC            | Fixed bottom-right `<details>` panel                                                                 | Collapsed by default; desktop TOC lives in the right rail.                                                                                          |

Breakpoint behavior:

- `< lg`: no left sidebar; menu button opens the drawer.
- `lg`: left wiki nav sidebar.
- `xl`: right TOC and tags rail appear on note pages.
- Use `gap-*` over `space-y-*`, and `size-*` when width and height match.
- Sticky surfaces use `StickySurface` from `src/components/ui/sticky-surface/`.

## Editorial Patterns

- **Flat cards**: `NoteCard` uses a hairline `ring-1 ring-border/70`, no heavy shadow or gradient; hover shifts to `bg-card/70`, `ring-accent/50`, and an accent title. Optional `category`, `tags`, and `updatedAt` props render as mono metadata inside the card; `/all/` passes them to keep metadata within the card bounds.
- **Hairline sections**: sections start with `border-t border-border/70 pt-6` or `border-b border-border/60`; metadata and actions separate with `border-border/60`.
- **Small controls**: buttons and metadata links use compact mono uppercase type. Actions are at least `h-8` (32px) on touch sizes; small text links in nav, tags, TOC, colophon, and footer keep `min-h-6` (24px) to satisfy touch-target and Lighthouse checks.
- **Breadcrumbs and colophon**: mono uppercase, `/` separators marked `aria-hidden`, and plain links rather than pill containers.
- **Tag presentation**: plain `#tag` links in mono type; tag detail pages use the shared editorial header and `NoteGrid`.
- **Growth stage badge**: `GrowthStageBadge` is small mono uppercase (`h-5`, `rounded-sm`, `text-micro`), consistent on cards, headers, and changelog entries.
- **Note header**: breadcrumbs and action bar on one row; title and summary below; growth stage, updated date, reading time in a hairline meta row. Actions are Copy raw, View source, Download `.md`, and—when `SITE.repository` is configured—Edit and History links.
- **TOC rail**: vertical border rail with `border-l` and active link highlight via `text-foreground`; heading levels indent progressively.
- **Prose** (`src/assets/styles/prose.css`):
  - H2 has a short accent rule underneath; H3 is serif; H4 uses sans; H5 uses small mono uppercase.
  - Blockquotes are serif italic with a 2px accent left border and transparent background; nested blockquotes stay transparent.
  - Alerts are flat, lightly tinted, and use a 2px semantic border and mono uppercase title.
  - Inline code sits on a muted chip with a hairline border; code blocks are flat muted panels with a copy button in the top-right.
  - Tables use mono uppercase headers, hairline row dividers, and no header fill.
  - Footnotes are separated by a hairline and use a mono uppercase heading.
  - External links get a small arrow icon; heading anchors appear on hover/focus; Mermaid diagrams render as static SVG in a flat card container with a compact toolbar for zoom, Mermaid source disclosure, and a larger dialog view.

Avoid gradients, glossy shadows, oversized rounded corners, decorative blobs, and dashboard-style KPI cards. Overlays such as dialogs and drawers may use a soft shadow to separate them from the page.

## Motion and Interaction

- Transitions are short and functional (`transition-colors`, usually 150ms); drawers use 300ms transform/opacity transitions.
- Respect `prefers-reduced-motion` for non-essential motion (the mobile drawer already disables transitions).
- Every interactive control needs visible `:focus-visible` styling and a clear accessible name.
- Search dialog uses `[data-open-search]`, `[data-search-input]`, `[data-search-filter-category]`, `[data-search-filter-tag]`, `[data-search-recent-item]`, and `[data-search-result]`; keep these hooks stable for tests. The shortcut dialog opens via `?` or `[data-open-shortcuts]`.
- Dropdowns use the Bejamas Select primitive from `src/components/ui/select/` (powered by `@data-slot/select`), not raw `<select>` elements. Give filter controls stable `data-*` attributes on the Select root and listen for `select:change`; read or set values through `src/lib/select-control.ts`.
- Copy code toggles `Copy` to `Copied` and sets `data-copied="true"`; sidebar filter uses `[data-nav-filter]`, `[data-nav-note]`, and `[data-nav-filter-clear]`; theme toggle is `#theme-toggle` with `aria-pressed`.

## Accessibility Requirements

- Target WCAG 2.1 AA for every page; `e2e/accessibility.e2e.ts` runs axe on home, note, category, changelog, tags, 404, and note dark mode.
- One H1 per page. Frontmatter `title` is the note H1; body H1s are stripped.
- Preserve landmarks (`banner`, `main#main-content`, `navigation`, `complementary`) and the skip link.
- Icon-only controls need an accessible label; decorative icons and separators use `aria-hidden="true"`.
- Touch targets: interactive text links in dense chrome keep `min-h-6`; primary buttons use at least `h-8`; icon buttons use `size-*` with sufficient hit area.
- Do not remove focus outlines; use tokens (`outline-ring`, ring utilities) for focus states.
- Check both light and dark themes and 390px mobile width for horizontal overflow when changing layout or prose styles.

## Screenshots

README previews live in `docs/assets/` and are referenced from `README.md`.

- Current convention: desktop **1680x963**, dark theme, production preview (no Astro dev toolbar), viewport capture (not full page), top of the page.
- Current files: `preview-home.png`, `preview-note.png`, `preview-note-2.png`, `preview-changelog.png`, `preview-tags.png`.
- Generate against a production build, for example with `bun run preview --host 127.0.0.1 --port 4322`, then use Playwright with a `1680x963` viewport and dark color scheme.
- Avoid capturing hover/focus states or the sidebar mid-scroll unless the screenshot intentionally demonstrates them. For note pages, ensure the sidebar filter starts at its top and the TOC is visible.
- Regenerate affected screenshots when the corresponding UI changes, and check their rendered dimensions before committing.

## Quality Targets

- Lighthouse desktop assertions in `lighthouserc.json`: performance >= 0.95, accessibility = 1, best-practices >= 0.95, SEO = 1 for `/` and `/wiki/notes/markdown-kitchen-sink/`.
- Keep font preloads and layout dimensions stable to protect CLS; previous runs reached CLS 0 on the measured pages.
- Keep primary content readable without JavaScript; client scripts only enhance interaction (search, copy, drawer, TOC highlight, theme).
- Run `bun run test:quality` for visual or interaction changes, and add new pages to the axe page list in `e2e/accessibility.e2e.ts`.
