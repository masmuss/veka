export interface PagefindResultData {
  url: string;
  excerpt: string;
  meta: {
    title: string;
    [key: string]: string;
  };
}

interface PagefindSearchResult {
  data: () => Promise<PagefindResultData>;
}

interface PagefindSearchOptions {
  filters?: Record<string, string>;
}

interface PagefindRankingOptions {
  ranking?: {
    metaWeights?: Record<string, number>;
  };
}

export interface PagefindModule {
  init: () => Promise<void>;
  search: (
    query: string,
    options?: PagefindSearchOptions,
  ) => Promise<{ results: PagefindSearchResult[] }>;
  options?: (options: PagefindRankingOptions) => Promise<void>;
}

export function normalizeResultUrl(
  result: PagefindResultData,
): PagefindResultData {
  const cleaned = result.url
    .replace(/^\/dist\//, "/")
    .replace(/\/index\.html$/, "/")
    .replace(/\.html$/, "/");

  return {
    ...result,
    url: cleaned.endsWith("/") ? cleaned : `${cleaned}/`,
  };
}

export function isSafeResultUrl(url: string): boolean {
  return url.startsWith("/") && !url.startsWith("//") && !url.includes("\\");
}

export function formatResultCount(shown: number, total: number): string {
  if (total > shown) {
    return `Showing ${shown} of ${total} results`;
  }
  return `${total} ${total === 1 ? "result" : "results"} found`;
}
