export const NOTE_SLUG_PATTERN = /^[a-z0-9]+(?:[-/][a-z0-9]+)*$/;

export function normalizeNoteSlug(value: string): string {
  return value
    .trim()
    .replace(/^\/+|\/+$/g, "")
    .replace(/\s+/g, "-")
    .replace(/\/+/g, "/")
    .toLowerCase();
}

export function normalizeRedirectPath(value: string): string {
  return normalizeNoteSlug(value)
    .replace(/^wiki\//, "")
    .replace(/\.(md|mdx)$/i, "");
}

export function getWikiHref(slug: string): string {
  return slug === "index" ? "/wiki/" : `/wiki/${slug}/`;
}

export function getNoteSlug(note: {
  id: string;
  data?: { slug?: string | null };
}): string {
  if (note.id === "index") return "index";
  return note.data?.slug ? normalizeNoteSlug(note.data.slug) : note.id;
}

export function getNoteHref(note: {
  id: string;
  data?: { slug?: string | null };
}): string {
  return getWikiHref(getNoteSlug(note));
}
