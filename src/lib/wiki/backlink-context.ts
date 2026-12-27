import type { WikiLinkOccurrence } from "./wiki-links";

const MARKER = "\uE000";
const ELLIPSIS = "…";
const MAX_BEFORE = 90;
const MAX_AFTER = 110;
const SENTENCE_END = /[.!?](?=\s|$)|\n\s*\n/g;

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

function trimStartToWord(text: string, budget: number): string {
  if (text.length <= budget) return text;
  const slice = text.slice(-budget);
  const spaceIndex = slice.indexOf(" ");
  const trimmed =
    spaceIndex >= 0 && spaceIndex < slice.length - 1
      ? slice.slice(spaceIndex + 1)
      : slice;
  return `${ELLIPSIS}${trimmed.trimStart()}`;
}

function trimEndToWord(text: string, budget: number): string {
  if (text.length <= budget) return text;
  const slice = text.slice(0, budget);
  const spaceIndex = slice.lastIndexOf(" ");
  const trimmed = spaceIndex > 0 ? slice.slice(0, spaceIndex) : slice;
  return `${trimmed.trimEnd()}${ELLIPSIS}`;
}

export function extractBacklinkContext(
  markdown: string,
  occurrence: Pick<WikiLinkOccurrence, "index" | "length">,
): string {
  const start = occurrence.index;
  const end = start + occurrence.length;
  if (start < 0 || end > markdown.length) return "";

  const beforeText = markdown.slice(0, start);
  let sentenceStart = 0;
  for (const match of beforeText.matchAll(SENTENCE_END)) {
    sentenceStart = (match.index ?? 0) + match[0].length;
  }

  const tail = markdown.slice(end);
  const boundary = new RegExp(SENTENCE_END.source).exec(tail);
  let sentenceEnd = markdown.length;
  if (boundary) {
    const isPunctuation = /^[.!?]/.test(boundary[0]);
    sentenceEnd = end + boundary.index + (isPunctuation ? 1 : 0);
  }

  const rawLink = markdown.slice(start, end);
  const sentence = `${markdown.slice(sentenceStart, start)}${MARKER}${markdown.slice(end, sentenceEnd)}`;
  const cleaned = cleanMarkdownText(sentence);
  const markerIndex = cleaned.indexOf(MARKER);
  if (markerIndex === -1) return "";

  const rawBefore = cleaned.slice(0, markerIndex);
  const rawAfter = cleaned.slice(markerIndex + MARKER.length);
  const spaceBefore = /\s$/.test(rawBefore);
  const spaceAfter = /^\s/.test(rawAfter);
  const beforeTrimmed = rawBefore.trim();
  const afterTrimmed = rawAfter.trim();
  const before = trimStartToWord(beforeTrimmed, MAX_BEFORE);
  const after = trimEndToWord(afterTrimmed, MAX_AFTER);
  const label = wikiLinkLabel(rawLink).trim();
  if (!label) return "";

  const beforeSeparator = before && (spaceBefore || before !== beforeTrimmed);
  const afterSeparator = after && (spaceAfter || after !== afterTrimmed);
  const prefix = before ? `${before}${beforeSeparator ? " " : ""}` : "";
  const suffix = after ? `${afterSeparator ? " " : ""}${after}` : "";
  return `${prefix}${label}${suffix}`.trim();
}
