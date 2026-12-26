const URL_PATTERN = /https?:\/\/[^\s<>"'`)\]]+/g;
const TRAILING_PUNCTUATION = /[.,;:!?]+$/;
const IGNORED_HOSTS = new Set([
  "example.com",
  "example.net",
  "example.org",
  "localhost",
  "127.0.0.1",
  "placehold.co",
  "your-domain.com",
]);
const BLOCKED_STATUSES = new Set([401, 403, 405, 429]);

type ExternalLinkState = "ok" | "blocked" | "broken";

function stripMarkdownCode(markdown: string): string {
  return markdown
    .replace(/^ {0,3}(`{3,}|~{3,})[^\n]*\n[\s\S]*?^ {0,3}\1\s*$/gm, "")
    .replace(/`[^`\n]*`/g, "");
}

export function extractExternalUrls(markdown: string): string[] {
  const urls = new Set<string>();

  for (const match of stripMarkdownCode(markdown).matchAll(URL_PATTERN)) {
    const url = match[0].replace(TRAILING_PUNCTUATION, "");
    if (url) urls.add(url);
  }

  return [...urls].toSorted((a, b) => a.localeCompare(b));
}

export function isIgnoredExternalUrl(
  rawUrl: string,
  siteOrigin?: string,
): boolean {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return true;
  }

  if (siteOrigin && url.origin === new URL(siteOrigin).origin) return true;

  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  return IGNORED_HOSTS.has(host);
}

export function classifyExternalStatus(status: number): ExternalLinkState {
  if (status >= 200 && status < 400) return "ok";
  if (BLOCKED_STATUSES.has(status)) return "blocked";
  return "broken";
}
