import type { WikiEntry } from "./types";
import { extractBacklinkContext } from "./backlink-context";
import { toNoteSummary, type NoteSummary } from "./notes";
import {
  buildWikiIndex,
  extractWikiLinkOccurrences,
  extractWikiLinks,
  resolveWikiTarget,
} from "./wiki-links";

const MAX_CONTEXTS_PER_SOURCE = 2;

export interface BacklinkSummary extends NoteSummary {
  contexts: string[];
}

function byUpdatedAtDesc(a: WikiEntry, b: WikiEntry): number {
  return b.data.updatedAt.valueOf() - a.data.updatedAt.valueOf();
}

function bySummaryUpdatedAtDesc(
  a: BacklinkSummary,
  b: BacklinkSummary,
): number {
  return (
    b.updatedAt.valueOf() - a.updatedAt.valueOf() ||
    a.title.localeCompare(b.title)
  );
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

interface BacklinkRecord {
  entry: WikiEntry;
  contexts: string[];
}

export function buildBacklinkDetailsMap(
  entries: WikiEntry[],
): Map<string, BacklinkSummary[]> {
  const index = buildWikiIndex(
    entries.map((entry) => ({
      id: entry.id,
      aliases: entry.data.aliases ?? [],
    })),
  );
  const byTarget = new Map<string, Map<string, BacklinkRecord>>();

  for (const entry of entries) {
    const body = entry.body ?? "";
    const sourceId = entry.id.toLowerCase();

    for (const occurrence of extractWikiLinkOccurrences(body)) {
      const { id } = resolveWikiTarget(occurrence.target, index);
      if (!id || id === sourceId) continue;

      let sources = byTarget.get(id);
      if (!sources) {
        sources = new Map();
        byTarget.set(id, sources);
      }

      let record = sources.get(sourceId);
      if (!record) {
        record = { entry, contexts: [] };
        sources.set(sourceId, record);
      }
      if (record.contexts.length >= MAX_CONTEXTS_PER_SOURCE) continue;

      const context = extractBacklinkContext(body, occurrence);
      if (context && !record.contexts.includes(context)) {
        record.contexts.push(context);
      }
    }
  }

  const details = new Map<string, BacklinkSummary[]>();
  for (const [targetId, sources] of byTarget) {
    details.set(
      targetId,
      Array.from(sources.values())
        .map(({ entry, contexts }) =>
          Object.assign(toNoteSummary(entry), { contexts }),
        )
        .toSorted(bySummaryUpdatedAtDesc),
    );
  }

  return details;
}
