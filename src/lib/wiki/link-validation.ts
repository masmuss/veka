import { extractHeadingSlugs } from "./headings";
import {
  buildWikiIndex,
  extractWikiLinks,
  normalizeWikiTarget,
  resolveWikiTarget,
  slugifyHeading,
  type WikiIndex,
} from "./wiki-links";

export interface WikiLinkDocument {
  id: string;
  relativePath: string;
  body: string;
  draft: boolean;
  aliases: string[];
}

export interface WikiLinkValidationResult {
  errors: string[];
  warnings: string[];
}

function findDuplicateBasenames(documents: WikiLinkDocument[]): string[] {
  const basenameCounts = new Map<string, string[]>();

  for (const document of documents) {
    const basename =
      normalizeWikiTarget(document.id).split("/").pop() ?? document.id;
    const matches = basenameCounts.get(basename) ?? [];
    matches.push(normalizeWikiTarget(document.id));
    basenameCounts.set(basename, matches);
  }

  return [...basenameCounts.entries()].flatMap(([basename, matches]) =>
    matches.length > 1
      ? [
          `Duplicate basename "${basename}": ${matches.join(", ")} (use path-qualified links)`,
        ]
      : [],
  );
}

function buildHeadingSlugMap(
  documents: WikiLinkDocument[],
): Map<string, Set<string>> {
  return new Map(
    documents.map((document) => [
      normalizeWikiTarget(document.id),
      new Set(extractHeadingSlugs(document.body)),
    ]),
  );
}

interface ValidationContext {
  publishedIndex: WikiIndex;
  fullIndex: WikiIndex;
  headingSlugs: Map<string, Set<string>>;
}

function validateDocumentLinks(
  document: WikiLinkDocument,
  context: ValidationContext,
): string[] {
  const index = document.draft ? context.fullIndex : context.publishedIndex;
  const errors: string[] = [];

  for (const link of extractWikiLinks(document.body)) {
    const resolution = resolveWikiTarget(link.target, index);
    const linkLabel = link.heading
      ? `[[${link.target}#${link.heading}]]`
      : `[[${link.target}]]`;

    if (resolution.ambiguous.length > 0) {
      errors.push(
        `${document.relativePath}: ambiguous wiki link ${linkLabel} matches ${resolution.ambiguous.join(", ")}`,
      );
      continue;
    }

    if (!resolution.id) {
      const draftTarget = document.draft
        ? null
        : resolveWikiTarget(link.target, context.fullIndex).id;
      errors.push(
        draftTarget
          ? `${document.relativePath}: wiki link ${linkLabel} points to a draft note`
          : `${document.relativePath}: broken wiki link ${linkLabel}`,
      );
      continue;
    }

    if (!link.heading) continue;

    const requestedSlug = slugifyHeading(link.heading);
    if (!context.headingSlugs.get(resolution.id)?.has(requestedSlug)) {
      errors.push(
        `${document.relativePath}: missing heading "${link.heading}" (#${requestedSlug}) in ${resolution.id}`,
      );
    }
  }

  return errors;
}

export function validateWikiLinks(
  documents: WikiLinkDocument[],
): WikiLinkValidationResult {
  const publishedIndex = buildWikiIndex(
    documents.filter((document) => !document.draft),
  );
  const context: ValidationContext = {
    publishedIndex,
    fullIndex: buildWikiIndex(documents),
    headingSlugs: buildHeadingSlugMap(documents),
  };
  const errors = documents.flatMap((document) =>
    validateDocumentLinks(document, context),
  );

  return {
    errors,
    warnings: findDuplicateBasenames(documents),
  };
}
