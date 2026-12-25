export interface WikiLinkReference {
  target: string;
  alias?: string;
  heading?: string;
}

export interface WikiIndex {
  ids: Set<string>;
  byBasename: Map<string, string[]>;
}

export interface WikiTargetResolution {
  id: string | null;
  ambiguous: string[];
}

const WIKI_LINK_PATTERN = /\[\[([^\[\]]+?)\]\]/g;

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

export function buildWikiIndex(ids: string[]): WikiIndex {
  const normalizedIds = new Set(ids.map((id) => normalizeWikiTarget(id)));
  const byBasename = new Map<string, string[]>();

  for (const id of ids) {
    const normalizedId = normalizeWikiTarget(id);
    const basename = normalizeWikiTarget(basenameOf(id));
    const existing = byBasename.get(basename);

    if (existing) {
      existing.push(normalizedId);
    } else {
      byBasename.set(basename, [normalizedId]);
    }
  }

  return { ids: normalizedIds, byBasename };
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
  return heading
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .replace(/\s+/g, "-");
}
