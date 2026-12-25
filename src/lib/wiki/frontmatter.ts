import { parse } from "yaml";

export interface ParsedMarkdown {
  data: Record<string, unknown>;
  body: string;
}

const FRONTMATTER_PATTERN = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function splitFrontmatter(source: string): ParsedMarkdown {
  const match = source.match(FRONTMATTER_PATTERN);
  if (!match) return { data: {}, body: source };

  const parsed: unknown = parse(match[1]);
  return {
    data: isRecord(parsed) ? parsed : {},
    body: source.slice(match[0].length),
  };
}
