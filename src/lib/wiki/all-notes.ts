import { humanizeSegment } from "./labels";
import { toNoteSummary, type NoteSummary } from "./notes";
import { getWikiHref } from "./slug";
import type { WikiEntry } from "./types";

interface AllNoteEntry extends NoteSummary {
  href: string;
  category: string | null;
  categoryLabel: string | null;
  tags: string[];
}

interface AllNotesIndex {
  notes: AllNoteEntry[];
  categories: Array<{ slug: string; label: string }>;
  tags: string[];
}

export function buildAllNotes(entries: WikiEntry[]): AllNotesIndex {
  const notes: AllNoteEntry[] = [];
  const categories = new Map<string, string>();
  const tags = new Set<string>();

  for (const entry of entries) {
    if (entry.id === "index") continue;

    const summary = toNoteSummary(entry);
    const [firstSegment, ...rest] = entry.id.split("/");
    const category = rest.length > 0 ? firstSegment : null;
    const categoryLabel = category ? humanizeSegment(category) : null;
    if (category && categoryLabel) {
      categories.set(category, categoryLabel);
    }

    const noteTags = entry.data.tags ?? [];
    for (const tag of noteTags) {
      tags.add(tag);
    }

    notes.push({
      ...summary,
      href: getWikiHref(summary.slug),
      category,
      categoryLabel,
      tags: [...noteTags],
    });
  }

  return {
    notes: notes.toSorted(
      (a, b) => a.title.localeCompare(b.title) || a.slug.localeCompare(b.slug),
    ),
    categories: [...categories.entries()]
      .map(([slug, label]) => ({ slug, label }))
      .toSorted((a, b) => a.label.localeCompare(b.label)),
    tags: [...tags].toSorted((a, b) => a.localeCompare(b)),
  };
}
