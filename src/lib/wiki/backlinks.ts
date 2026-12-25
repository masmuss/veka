import type { CollectionEntry } from "astro:content";
import {
  buildWikiIndex,
  extractWikiLinks,
  resolveWikiTarget,
} from "./wiki-links";

export type WikiEntry = CollectionEntry<"wiki">;

function byUpdatedAtDesc(a: WikiEntry, b: WikiEntry): number {
  return b.data.updatedAt.valueOf() - a.data.updatedAt.valueOf();
}

export function buildBacklinkMap(
  entries: WikiEntry[],
): Map<string, WikiEntry[]> {
  const index = buildWikiIndex(
    entries.map((entry) => ({
      id: entry.id,
      aliases: entry.data.aliases ?? [],
    })),
  );
  const backlinks = new Map<string, WikiEntry[]>();

  for (const entry of entries) {
    const seen = new Set<string>();

    for (const link of extractWikiLinks(entry.body ?? "")) {
      const { id } = resolveWikiTarget(link.target, index);
      if (!id || id === entry.id.toLowerCase() || seen.has(id)) continue;

      seen.add(id);
      const list = backlinks.get(id) ?? [];
      list.push(entry);
      backlinks.set(id, list);
    }
  }

  for (const [id, linkedEntries] of backlinks) {
    backlinks.set(id, linkedEntries.toSorted(byUpdatedAtDesc));
  }

  return backlinks;
}
