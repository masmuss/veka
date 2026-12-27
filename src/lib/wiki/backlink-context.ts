import type { WikiLinkOccurrence } from "./wiki-links";

const MARKER = "\uE000";
const ELLIPSIS = "…";
const MAX_BEFORE = 90;
const MAX_AFTER = 110;
const SENTENCE_END = /[.!?](?=\s|$)|\n\s*\n/g;

interface TrimmedText {
  text: string;
  truncated: boolean;
}

interface ContextParts {
  rawBefore: string;
  rawAfter: string;
  label: string;
}

function cleanMarkdownText(text: string): string {
  return text
    .replace(/\[\[([^[\]]+?)\]\]/g, (_match, raw: string) => {
      const [targetAndHeading, ...aliasParts] = raw.split("|");
      const alias = aliasParts.join("|").trim();
      if (alias) return alias;
      return targetAndHeading.split("#")[0].trim();
    })
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/(\*\*|__|~~)/g, "")
    .replace(/^[ \t]*(?:#{1,6}|>|[-*+]|\d+\.)[ \t]+/gm, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function wikiLinkLabel(rawLink: string): string {
  const inner = rawLink.replace(/^\[\[|\]\]$/g, "");
  const [targetAndHeading, ...aliasParts] = inner.split("|");
  const alias = aliasParts.join("|").trim();
  if (alias) return alias;
  return targetAndHeading.split("#")[0].trim();
}

function isValidOccurrence(
  markdownLength: number,
  start: number,
  end: number,
): boolean {
  return start >= 0 && end <= markdownLength;
}

function findSentenceStart(markdown: string, start: number): number {
  let sentenceStart = 0;
  for (const match of markdown.slice(0, start).matchAll(SENTENCE_END)) {
    sentenceStart = (match.index ?? 0) + match[0].length;
  }
  return sentenceStart;
}

function boundaryOffset(rawBoundary: string): number {
  return /^[.!?]/.test(rawBoundary) ? rawBoundary.length : 0;
}

function findSentenceEnd(markdown: string, end: number): number {
  const boundary = new RegExp(SENTENCE_END.source).exec(markdown.slice(end));
  if (!boundary) return markdown.length;
  return end + boundary.index + boundaryOffset(boundary[0]);
}

function withSentenceMarker(
  markdown: string,
  start: number,
  end: number,
): string {
  const before = markdown.slice(findSentenceStart(markdown, start), start);
  const after = markdown.slice(end, findSentenceEnd(markdown, end));
  return `${before}${MARKER}${after}`;
}

function splitCleanContext(
  cleaned: string,
  rawLink: string,
): ContextParts | null {
  const markerIndex = cleaned.indexOf(MARKER);
  if (markerIndex === -1) return null;
  return {
    rawBefore: cleaned.slice(0, markerIndex),
    rawAfter: cleaned.slice(markerIndex + MARKER.length),
    label: wikiLinkLabel(rawLink).trim(),
  };
}

function trimStartToWord(text: string, budget: number): TrimmedText {
  if (text.length <= budget) return { text, truncated: false };
  const slice = text.slice(-budget);
  const spaceIndex = slice.indexOf(" ");
  const canTrimWholeWord = spaceIndex >= 0 && spaceIndex < slice.length - 1;
  const trimmed = canTrimWholeWord ? slice.slice(spaceIndex + 1) : slice;
  return { text: `${ELLIPSIS}${trimmed.trimStart()}`, truncated: true };
}

function trimEndToWord(text: string, budget: number): TrimmedText {
  if (text.length <= budget) return { text, truncated: false };
  const slice = text.slice(0, budget);
  const spaceIndex = slice.lastIndexOf(" ");
  const trimmed = spaceIndex > 0 ? slice.slice(0, spaceIndex) : slice;
  return { text: `${trimmed.trimEnd()}${ELLIPSIS}`, truncated: true };
}

function prepareBefore(rawBefore: string): string {
  const trimmed = rawBefore.trim();
  if (!trimmed) return "";
  const result = trimStartToWord(trimmed, MAX_BEFORE);
  const needsGap = /\s$/.test(rawBefore) || result.truncated;
  return needsGap ? `${result.text} ` : result.text;
}

function prepareAfter(rawAfter: string): string {
  const trimmed = rawAfter.trim();
  if (!trimmed) return "";
  const result = trimEndToWord(trimmed, MAX_AFTER);
  const needsGap = /^\s/.test(rawAfter) || result.truncated;
  return needsGap ? ` ${result.text}` : result.text;
}

function composeContext(parts: ContextParts): string {
  return `${prepareBefore(parts.rawBefore)}${parts.label}${prepareAfter(parts.rawAfter)}`.trim();
}

export function extractBacklinkContext(
  markdown: string,
  occurrence: Pick<WikiLinkOccurrence, "index" | "length">,
): string {
  const start = occurrence.index;
  const end = start + occurrence.length;
  if (!isValidOccurrence(markdown.length, start, end)) return "";

  const rawLink = markdown.slice(start, end);
  const sentence = withSentenceMarker(markdown, start, end);
  const parts = splitCleanContext(cleanMarkdownText(sentence), rawLink);
  if (!parts) return "";

  return composeContext(parts);
}
