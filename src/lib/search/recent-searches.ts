export const RECENT_SEARCHES_LIMIT = 5;

export function parseRecentSearches(raw: string | null): string[] {
  if (!raw) return [];

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const unique: string[] = [];
    const seen = new Set<string>();
    for (const item of parsed) {
      if (typeof item !== "string") continue;
      const trimmed = item.trim();
      const key = trimmed.toLowerCase();
      if (!trimmed || seen.has(key)) continue;
      seen.add(key);
      unique.push(trimmed);
      if (unique.length >= RECENT_SEARCHES_LIMIT) break;
    }
    return unique;
  } catch {
    return [];
  }
}

export function addRecentSearch(
  searches: readonly string[],
  query: string,
): string[] {
  const trimmed = query.trim();
  if (!trimmed) return searches.slice(0, RECENT_SEARCHES_LIMIT);

  const rest = searches.filter(
    (item) => item.toLowerCase() !== trimmed.toLowerCase(),
  );
  return [trimmed, ...rest].slice(0, RECENT_SEARCHES_LIMIT);
}
