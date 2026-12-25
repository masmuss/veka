import type { CollectionEntry } from "astro:content";

export type WikiEntryData = Pick<CollectionEntry<"wiki">, "data">;

export function isEntryVisible(
  entry: WikiEntryData,
  includeDrafts = false,
): boolean {
  return includeDrafts || !entry.data.draft;
}

export function filterVisibleEntries<T extends WikiEntryData>(
  entries: T[],
  includeDrafts = false,
): T[] {
  return includeDrafts
    ? entries
    : entries.filter((entry) => isEntryVisible(entry));
}
