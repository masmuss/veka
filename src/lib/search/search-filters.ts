import { humanizeSegment } from "@/lib/wiki/labels";
import type { WikiEntry } from "@/lib/wiki/types";

interface SearchFilterOptions {
  categories: string[];
  tags: string[];
}

export function getSearchCategory(entry: Pick<WikiEntry, "id">): string | null {
  const [segment, ...rest] = entry.id.split("/");
  if (rest.length === 0 || !segment) return null;
  return humanizeSegment(segment);
}

export function buildSearchFilters(entries: WikiEntry[]): SearchFilterOptions {
  const categories = new Set<string>();
  const tags = new Set<string>();

  for (const entry of entries) {
    const category = getSearchCategory(entry);
    if (category) categories.add(category);
    for (const tag of entry.data.tags ?? []) {
      tags.add(tag);
    }
  }

  return {
    categories: [...categories].toSorted((a, b) => a.localeCompare(b)),
    tags: [...tags].toSorted((a, b) => a.localeCompare(b)),
  };
}
