import { humanizeSegment } from "./labels";
import { assertKnownCategoryPaths, type WikiCategoryOrder } from "./nav-order";
import { toNoteSummary, type NoteSummary } from "./notes";
import { compareManualOrder } from "./sort-order";
import type { WikiEntry } from "./types";

interface WikiCategorySummary {
  slug: string;
  label: string;
  href: string;
  noteCount: number;
}

export interface WikiCategory extends WikiCategorySummary {
  notes: NoteSummary[];
  children: WikiCategorySummary[];
}

interface CategoryDraft {
  slug: string;
  label: string;
  order?: number;
  notes: WikiEntry[];
  childSlugs: Set<string>;
}

function categoryHref(slug: string): string {
  return `/wiki/${slug}/`;
}

function createDraft(
  slug: string,
  segment: string,
  order: number | undefined,
): CategoryDraft {
  return {
    slug,
    label: humanizeSegment(segment),
    order,
    notes: [],
    childSlugs: new Set(),
  };
}

function compareNotes(a: WikiEntry, b: WikiEntry): number {
  const manual = compareManualOrder(a.data.order, b.data.order);
  if (manual !== null) return manual;
  return a.data.title.localeCompare(b.data.title);
}

function compareDrafts(a: CategoryDraft, b: CategoryDraft): number {
  const manual = compareManualOrder(a.order, b.order);
  if (manual !== null) return manual;
  return a.label.localeCompare(b.label);
}

export function buildWikiCategories(
  entries: WikiEntry[],
  categoryOrder: WikiCategoryOrder = new Map(),
): WikiCategory[] {
  const drafts = new Map<string, CategoryDraft>();

  for (const entry of entries) {
    if (entry.id === "index") continue;

    const segments = entry.id.split("/");
    const folders = segments.slice(0, -1);
    if (folders.length === 0) continue;

    let parentSlug = "";
    for (let index = 0; index < folders.length; index += 1) {
      const slug = folders.slice(0, index + 1).join("/");
      if (!drafts.has(slug)) {
        drafts.set(
          slug,
          createDraft(slug, folders[index], categoryOrder.get(slug)),
        );
        if (parentSlug) {
          drafts.get(parentSlug)?.childSlugs.add(slug);
        }
      }
      parentSlug = slug;
    }

    drafts.get(folders.join("/"))?.notes.push(entry);
  }

  assertKnownCategoryPaths(categoryOrder, new Set(drafts.keys()));

  const noteCounts = new Map<string, number>();
  function countNotes(slug: string): number {
    const cached = noteCounts.get(slug);
    if (cached !== undefined) return cached;

    const draft = drafts.get(slug);
    if (!draft) return 0;

    const total =
      draft.notes.length +
      [...draft.childSlugs].reduce((sum, child) => sum + countNotes(child), 0);
    noteCounts.set(slug, total);
    return total;
  }

  const summaries = new Map<string, WikiCategorySummary>();
  for (const draft of drafts.values()) {
    summaries.set(draft.slug, {
      slug: draft.slug,
      label: draft.label,
      href: categoryHref(draft.slug),
      noteCount: countNotes(draft.slug),
    });
  }

  return [...drafts.values()]
    .map((draft) => {
      const summary = summaries.get(draft.slug)!;
      return {
        slug: summary.slug,
        label: summary.label,
        href: summary.href,
        noteCount: summary.noteCount,
        notes: draft.notes
          .toSorted(compareNotes)
          .map((note) => toNoteSummary(note)),
        children: [...draft.childSlugs]
          .map((slug) => drafts.get(slug)!)
          .toSorted(compareDrafts)
          .map((child) => summaries.get(child.slug)!),
      };
    })
    .toSorted((a, b) => a.slug.localeCompare(b.slug));
}
