import { getCollection, type CollectionEntry } from "astro:content";
import type { GrowthStage } from "./types";

export interface NoteSummary {
  id: string;
  title: string;
  description: string;
  growthStage: GrowthStage;
  updatedAt: Date;
  isPinned: boolean;
}

export interface CategorizedNote {
  name: string;
  notes: NoteSummary[];
}

export interface HomeSections {
  pinned: NoteSummary[];
  recentlyUpdated: NoteSummary[];
}

export function toNoteSummary(note: CollectionEntry<"wiki">): NoteSummary {
  return {
    id: note.id,
    title: note.data.title,
    description: note.data.description || "",
    growthStage: note.data.growthStage,
    updatedAt: note.data.updatedAt,
    isPinned: note.data.isPinned,
  };
}

function byUpdatedAtDesc(a: NoteSummary, b: NoteSummary): number {
  return b.updatedAt.valueOf() - a.updatedAt.valueOf();
}

function byNameAsc(a: { name: string }, b: { name: string }): number {
  return a.name.localeCompare(b.name);
}

export async function getCategorizedNotes(): Promise<CategorizedNote[]> {
  const allNotes = await getCollection("wiki");

  const grouped: Record<string, NoteSummary[]> = {};
  for (const note of allNotes) {
    const category = getCategory(note.id);
    const notes = grouped[category] ?? [];
    notes.push(toNoteSummary(note));
    grouped[category] = notes;
  }

  return Object.entries(grouped)
    .map(([name, notes]) => ({
      name,
      notes: notes.toSorted(byUpdatedAtDesc),
    }))
    .toSorted(byNameAsc);
}

export function getCategory(noteId: string): string {
  return noteId === "index" ? "overview" : noteId.split("/")[0];
}

export async function getHomeSections(): Promise<HomeSections> {
  const allNotes = await getCollection("wiki");
  const summaries = allNotes
    .filter((note) => note.id !== "index")
    .map(toNoteSummary)
    .toSorted(byUpdatedAtDesc);

  return {
    pinned: summaries.filter((note) => note.isPinned),
    recentlyUpdated: summaries.slice(0, 5),
  };
}
