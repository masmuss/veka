import GithubSlugger from "github-slugger";

export interface WikiLinkReference {
  target: string;
  alias?: string;
  heading?: string;
}

export interface WikiDocument {
  id: string;
  aliases?: string[];
}

export interface WikiIndex {
  ids: Set<string>;
  byBasename: Map<string, string[]>;
  byAlias: Map<string, string[]>;
}

export interface WikiTargetResolution {
  id: string | null;
  ambiguous: string[];
}

const WIKI_LINK_PATTERN = /\[\[([^[\]]+?)\]\]/g;

export function normalizeWikiTarget(target: string): string {
  return target
    .trim()
    .replace(/\.(md|mdx)$/i, "")
    .replace(/^\/+/, "")
    .replace(/\s+/g, "-")
    .toLowerCase();
}

export function stripCodeFromMarkdown(markdown: string): string {
  return markdown.replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "");
}

export function extractWikiLinks(markdown: string): WikiLinkReference[] {
  const source = stripCodeFromMarkdown(markdown);
  const links: WikiLinkReference[] = [];

  for (const match of source.matchAll(WIKI_LINK_PATTERN)) {
    const raw = match[1];
    const [targetAndHeading, ...aliasParts] = raw.split("|");
    const [rawTarget, ...headingParts] = targetAndHeading.split("#");
    const target = rawTarget.trim();
    if (!target) continue;

    const heading = headingParts.join("#").trim();
    const alias = aliasParts.join("|").trim();

    links.push({
      target,
      ...(alias ? { alias } : {}),
      ...(heading ? { heading } : {}),
    });
  }

  return links;
}

function basenameOf(id: string): string {
  return id.split("/").pop() ?? id;
}

function addToLookup(
  lookup: Map<string, string[]>,
  key: string,
  id: string,
): void {
  const existing = lookup.get(key) ?? [];
  if (!existing.includes(id)) existing.push(id);
  lookup.set(key, existing);
}

function normalizeDocuments(
  documents: Array<string | WikiDocument>,
): WikiDocument[] {
  return documents.map((document) =>
    typeof document === "string" ? { id: document } : document,
  );
}

export function buildWikiIndex(
  documents: Array<string | WikiDocument>,
): WikiIndex {
  const entries = normalizeDocuments(documents);
  const ids = new Set<string>();
  const byBasename = new Map<string, string[]>();
  const byAlias = new Map<string, string[]>();

  for (const entry of entries) {
    const normalizedId = normalizeWikiTarget(entry.id);
    if (!normalizedId) continue;

    ids.add(normalizedId);
    const basename = normalizeWikiTarget(basenameOf(entry.id));
    addToLookup(byBasename, basename, normalizedId);

    for (const alias of entry.aliases ?? []) {
      const normalizedAlias = normalizeWikiTarget(alias);
      if (normalizedAlias && normalizedAlias !== normalizedId) {
        addToLookup(byAlias, normalizedAlias, normalizedId);
      }
    }
  }

  return { ids, byBasename, byAlias };
}

export function resolveWikiTarget(
  target: string,
  index: WikiIndex,
): WikiTargetResolution {
  const normalized = normalizeWikiTarget(target);

  if (!normalized) {
    return { id: null, ambiguous: [] };
  }

  if (index.ids.has(normalized)) {
    return { id: normalized, ambiguous: [] };
  }

  const aliasCandidates = index.byAlias.get(normalized) ?? [];
  if (aliasCandidates.length === 1) {
    return { id: aliasCandidates[0], ambiguous: [] };
  }
  if (aliasCandidates.length > 1) {
    return { id: null, ambiguous: aliasCandidates };
  }

  const basename = normalized.split("/").pop() ?? normalized;
  const candidates = index.byBasename.get(basename) ?? [];

  if (candidates.length === 1) {
    return { id: candidates[0], ambiguous: [] };
  }

  if (candidates.length > 1) {
    const exactMatch = candidates.find((id) => id === normalized);
    if (exactMatch) {
      return { id: exactMatch, ambiguous: [] };
    }
    return { id: null, ambiguous: candidates };
  }

  return { id: null, ambiguous: [] };
}

export function slugifyHeading(heading: string): string {
  return new GithubSlugger().slug(heading);
}
