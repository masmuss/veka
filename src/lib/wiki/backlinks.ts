import type { WikiEntry } from "./types";
import { extractBacklinkContext } from "./backlink-context";
import { toNoteSummary, type NoteSummary } from "./notes";
import {
  buildWikiIndex,
  extractWikiLinkOccurrences,
  extractWikiLinks,
  resolveWikiTarget,
  type WikiIndex,
  type WikiLinkOccurrence,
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

type BacklinkRecordMap = Map<string, Map<string, BacklinkRecord>>;

function getTargetSources(
  byTarget: BacklinkRecordMap,
  targetId: string,
): Map<string, BacklinkRecord> {
  let sources = byTarget.get(targetId);
  if (!sources) {
    sources = new Map();
    byTarget.set(targetId, sources);
  }
  return sources;
}

function getBacklinkRecord(
  sources: Map<string, BacklinkRecord>,
  sourceId: string,
  entry: WikiEntry,
): BacklinkRecord {
  let record = sources.get(sourceId);
  if (!record) {
    record = { entry, contexts: [] };
    sources.set(sourceId, record);
  }
  return record;
}

function appendContext(record: BacklinkRecord, context: string) {
  if (!context || record.contexts.includes(context)) return;
  record.contexts.push(context);
}

function addBacklinkOccurrence(
  byTarget: BacklinkRecordMap,
  index: WikiIndex,
  entry: WikiEntry,
  occurrence: WikiLinkOccurrence,
) {
  const { id } = resolveWikiTarget(occurrence.target, index);
  if (!id || id === entry.id.toLowerCase()) return;

  const sources = getTargetSources(byTarget, id);
  const record = getBacklinkRecord(sources, entry.id.toLowerCase(), entry);
  if (record.contexts.length >= MAX_CONTEXTS_PER_SOURCE) return;

  appendContext(record, extractBacklinkContext(entry.body ?? "", occurrence));
}

function toBacklinkSummary(record: BacklinkRecord): BacklinkSummary {
  return Object.assign(toNoteSummary(record.entry), {
    contexts: record.contexts,
  });
}

function collectBacklinkRecords(
  entries: WikiEntry[],
  index: WikiIndex,
): BacklinkRecordMap {
  const byTarget: BacklinkRecordMap = new Map();

  for (const entry of entries) {
    for (const occurrence of extractWikiLinkOccurrences(entry.body ?? "")) {
      addBacklinkOccurrence(byTarget, index, entry, occurrence);
    }
  }

  return byTarget;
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
  const byTarget = collectBacklinkRecords(entries, index);
  const details = new Map<string, BacklinkSummary[]>();

  for (const [targetId, sources] of byTarget) {
    const summaries = Array.from(sources.values())
      .map(toBacklinkSummary)
      .toSorted(bySummaryUpdatedAtDesc);
    details.set(targetId, summaries);
  }

  return details;
}
