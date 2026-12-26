import { getNoteSlug } from "./slug";
import type { GrowthStage, WikiEntry } from "./types";

export interface TagEntry {
  tag: string;
  count: number;
  items: Array<{
    id: string;
    slug: string;
    title: string;
    description: string;
    growthStage: GrowthStage;
    updatedAt: Date;
    isPinned: boolean;
  }>;
}

export function buildTags(entries: WikiEntry[]): TagEntry[] {
  const tagMap = new Map<string, TagEntry>();

  for (const note of entries) {
    if (note.id === "index") continue;

    for (const tag of note.data.tags ?? []) {
      const entry = getOrCreateTagEntry(tagMap, tag);
      addNoteToTagEntry(entry, note);
    }
  }

  return [...tagMap.values()].toSorted(
    (a, b) => b.count - a.count || a.tag.localeCompare(b.tag),
  );
}

function getOrCreateTagEntry(
  tagMap: Map<string, TagEntry>,
  tag: string,
): TagEntry {
  let entry = tagMap.get(tag);
  if (!entry) {
    entry = { tag, count: 0, items: [] };
    tagMap.set(tag, entry);
  }
  return entry;
}

function addNoteToTagEntry(entry: TagEntry, note: WikiEntry) {
  entry.count++;
  entry.items.push({
    id: note.id,
    slug: getNoteSlug(note),
    title: note.data.title,
    description: note.data.description || "",
    growthStage: note.data.growthStage,
    updatedAt: note.data.updatedAt,
    isPinned: note.data.isPinned ?? false,
  });
}
