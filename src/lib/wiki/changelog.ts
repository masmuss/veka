import { getNoteSlug } from "./slug";
import type { GrowthStage, WikiEntry } from "./types";

export interface ChangelogEntry {
  id: string;
  slug: string;
  title: string;
  description: string;
  updatedAt: Date;
  createdAt: Date;
  growthStage: GrowthStage;
  tags: string[];
  isNew: boolean;
}

export function buildChangelog(entries: WikiEntry[]): ChangelogEntry[] {
  return entries
    .filter((entry) => entry.id !== "index")
    .map((entry) => ({
      id: entry.id,
      slug: getNoteSlug(entry),
      title: entry.data.title,
      description: entry.data.description ?? "",
      updatedAt: entry.data.updatedAt,
      createdAt: entry.data.createdAt,
      growthStage: entry.data.growthStage,
      tags: entry.data.tags ?? [],
      isNew: entry.data.createdAt.valueOf() === entry.data.updatedAt.valueOf(),
    }))
    .toSorted(
      (a, b) =>
        b.updatedAt.valueOf() - a.updatedAt.valueOf() ||
        a.title.localeCompare(b.title),
    );
}
