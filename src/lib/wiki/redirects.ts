import { getWikiHref, normalizeNoteSlug, normalizeRedirectPath } from "./slug";

interface WikiRedirectSource {
  id: string;
  slug?: string | null;
  redirectFrom?: string[] | null;
}

interface WikiRedirect {
  from: string;
  to: string;
}

function sourceSlug(source: WikiRedirectSource): string {
  if (source.id === "index") return "index";
  return source.slug ? normalizeNoteSlug(source.slug) : source.id;
}

function collectReservedPaths(sources: WikiRedirectSource[]): Set<string> {
  const reserved = new Set<string>();

  for (const source of sources) {
    reserved.add(sourceSlug(source));

    const folders = source.id.split("/").filter(Boolean).slice(0, -1);
    for (let index = 1; index <= folders.length; index += 1) {
      reserved.add(folders.slice(0, index).join("/"));
    }
  }

  return reserved;
}

export function buildWikiRedirects(
  sources: WikiRedirectSource[],
): WikiRedirect[] {
  const reserved = collectReservedPaths(sources);
  const seen = new Set<string>();
  const redirects: WikiRedirect[] = [];

  for (const source of sources) {
    const slug = sourceSlug(source);
    const to = getWikiHref(slug);

    for (const rawPath of source.redirectFrom ?? []) {
      const from = normalizeRedirectPath(rawPath);
      if (!from || reserved.has(from) || seen.has(from)) continue;

      seen.add(from);
      redirects.push({ from, to });
    }
  }

  return redirects.toSorted((a, b) => a.from.localeCompare(b.from));
}
