import type { WikiEntry } from "./types";

type WikiEntryData = Pick<WikiEntry, "data">;

function isEntryVisible(entry: WikiEntryData, includeDrafts = false): boolean {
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
