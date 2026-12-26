import { toNoteSummary, type NoteSummary } from "./notes";
import type { WikiEntry } from "./types";

const TAG_WEIGHT = 2;
const LINK_WEIGHT = 4;
const DEFAULT_LIMIT = 3;

interface ScoredNote {
  candidate: WikiEntry;
  score: number;
}

function hasLinkBetween(
  firstId: string,
  secondId: string,
  incomingByEntry: Map<string, Set<string>>,
): boolean {
  return Boolean(
    incomingByEntry.get(firstId)?.has(secondId) ||
    incomingByEntry.get(secondId)?.has(firstId),
  );
}

function countSharedTags(current: WikiEntry, candidate: WikiEntry): number {
  const currentTags = new Set(current.data.tags ?? []);
  let count = 0;

  for (const tag of candidate.data.tags ?? []) {
    if (currentTags.has(tag)) count += 1;
  }

  return count;
}

export function buildRelatedNotesMap(
  entries: WikiEntry[],
  backlinkMap: Map<string, WikiEntry[]>,
  limit = DEFAULT_LIMIT,
): Map<string, NoteSummary[]> {
  const incomingByEntry = new Map(
    entries.map((entry) => [
      entry.id,
      new Set((backlinkMap.get(entry.id) ?? []).map((source) => source.id)),
    ]),
  );
  const relatedByEntry = new Map<string, NoteSummary[]>();

  for (const current of entries) {
    if (current.id === "index") {
      relatedByEntry.set(current.id, []);
      continue;
    }

    const scored: ScoredNote[] = [];

    for (const candidate of entries) {
      if (candidate.id === current.id || candidate.id === "index") continue;

      const sharedTagCount = countSharedTags(current, candidate);
      const isLinked = hasLinkBetween(
        current.id,
        candidate.id,
        incomingByEntry,
      );
      const score = sharedTagCount * TAG_WEIGHT + (isLinked ? LINK_WEIGHT : 0);

      if (score > 0) scored.push({ candidate, score });
    }

    scored.sort(
      (a, b) =>
        b.score - a.score ||
        b.candidate.data.updatedAt.valueOf() -
          a.candidate.data.updatedAt.valueOf() ||
        a.candidate.data.title.localeCompare(b.candidate.data.title),
    );

    relatedByEntry.set(
      current.id,
      scored.slice(0, limit).map(({ candidate }) => toNoteSummary(candidate)),
    );
  }

  return relatedByEntry;
}
