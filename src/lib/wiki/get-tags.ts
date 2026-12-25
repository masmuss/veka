import type { CollectionEntry } from "astro:content";
import { getVisibleWikiEntries } from "./content";
import type { GrowthStage } from "./types";

export interface TagEntry {
  tag: string;
  count: number;
  items: Array<{
    id: string;
    title: string;
    description: string;
    growthStage: GrowthStage;
    updatedAt: Date;
  }>;
}

export async function getTags(): Promise<TagEntry[]> {
  const allNotes = await getVisibleWikiEntries();
  const tagMap = new Map<string, TagEntry>();

  const notesToProcess = allNotes.filter((note) => note.id !== "index");

  for (const note of notesToProcess) {
    const tags = note.data.tags || [];
    for (const tag of tags) {
      const entry = getOrCreateTagEntry(tagMap, tag);
      addNoteToTagEntry(entry, note);
    }
  }

  return Array.from(tagMap.values()).toSorted((a, b) => b.count - a.count);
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

function addNoteToTagEntry(entry: TagEntry, note: CollectionEntry<"wiki">) {
  entry.count++;
  entry.items.push({
    id: note.id,
    title: note.data.title,
    description: note.data.description || "",
    growthStage: note.data.growthStage,
    updatedAt: note.data.updatedAt,
  });
}
