import { parseDate } from "./dates";
import { normalizeWikiTarget } from "./wiki-links";

interface ContentValidationDocument {
  id: string;
  relativePath: string;
  title?: string | null;
  createdAt?: Date | string | number | null;
  updatedAt?: Date | string | number | null;
  aliases: string[];
  slug?: string | null;
}

interface ContentValidationResult {
  errors: string[];
  warnings: string[];
}

interface AliasOwner {
  relativePath: string;
  alias: string;
}

interface TitleGroup {
  label: string;
  paths: Set<string>;
}

interface ContentValidationGroups {
  titles: Map<string, TitleGroup>;
  slugGroups: Map<string, Set<string>>;
  basenameGroups: Map<string, Set<string>>;
  idGroups: Map<string, Set<string>>;
  aliasGroups: Map<string, AliasOwner[]>;
}

function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function basenameOf(id: string): string {
  const normalized = normalizeWikiTarget(id);
  return normalized.split("/").pop() ?? normalized;
}

function effectiveSlug(document: ContentValidationDocument): string {
  if (document.id === "index") return "index";
  return normalizeWikiTarget(document.slug || document.id);
}

function addGroupValue(
  groups: Map<string, Set<string>>,
  key: string,
  value: string,
): void {
  const values = groups.get(key) ?? new Set<string>();
  values.add(value);
  groups.set(key, values);
}

function addTitle(
  titles: Map<string, TitleGroup>,
  document: ContentValidationDocument,
  title: string,
): void {
  const key = title.toLowerCase();
  const existing = titles.get(key);
  if (existing) {
    existing.paths.add(document.relativePath);
    return;
  }

  titles.set(key, {
    label: title,
    paths: new Set([document.relativePath]),
  });
}

function validateDocumentDates(
  document: ContentValidationDocument,
  errors: string[],
): void {
  const createdAt = parseDate(document.createdAt);
  const updatedAt = parseDate(document.updatedAt);
  if (!createdAt) {
    errors.push(`${document.relativePath}: missing or invalid createdAt`);
  }
  if (!updatedAt) {
    errors.push(`${document.relativePath}: missing or invalid updatedAt`);
  }
  if (createdAt && updatedAt && updatedAt < createdAt) {
    errors.push(
      `${document.relativePath}: updatedAt (${formatDate(updatedAt)}) is earlier than createdAt (${formatDate(createdAt)})`,
    );
  }
}

function addAliasOwner(
  aliasGroups: Map<string, AliasOwner[]>,
  alias: string,
  relativePath: string,
  rawAlias: string,
): void {
  const owners = aliasGroups.get(alias) ?? [];
  owners.push({ relativePath, alias: rawAlias });
  aliasGroups.set(alias, owners);
}

function collectAliases(
  aliasGroups: Map<string, AliasOwner[]>,
  document: ContentValidationDocument,
  normalizedId: string,
): void {
  const ownBasename = basenameOf(document.id);
  const seenAliases = new Set<string>();

  for (const rawAlias of document.aliases) {
    const alias = normalizeWikiTarget(rawAlias);
    if (!alias || alias === normalizedId || alias === ownBasename) continue;
    if (seenAliases.has(alias)) continue;
    seenAliases.add(alias);
    addAliasOwner(aliasGroups, alias, document.relativePath, rawAlias);
  }
}

function collectDocument(
  document: ContentValidationDocument,
  groups: ContentValidationGroups,
  errors: string[],
): void {
  const title = document.title?.trim() ?? "";
  if (title) addTitle(groups.titles, document, title);

  addGroupValue(
    groups.slugGroups,
    effectiveSlug(document),
    document.relativePath,
  );
  const normalizedId = normalizeWikiTarget(document.id);
  addGroupValue(groups.idGroups, normalizedId, document.relativePath);
  addGroupValue(
    groups.basenameGroups,
    basenameOf(document.id),
    document.relativePath,
  );

  validateDocumentDates(document, errors);
  collectAliases(groups.aliasGroups, document, normalizedId);
}

function collectDuplicateTitleWarnings(
  titles: Map<string, TitleGroup>,
  warnings: string[],
): void {
  for (const { label, paths } of titles.values()) {
    if (paths.size > 1) {
      warnings.push(
        `Duplicate title "${label}": ${[...paths].toSorted().join(", ")}`,
      );
    }
  }
}

function collectDuplicateSlugErrors(
  slugGroups: Map<string, Set<string>>,
  errors: string[],
): void {
  for (const [slug, paths] of slugGroups) {
    if (paths.size > 1) {
      errors.push(
        `Duplicate slug "${slug}": ${[...paths].toSorted().join(", ")}`,
      );
    }
  }
}

function canonicalOwnersFor(
  alias: string,
  ownerPath: string,
  idGroups: Map<string, Set<string>>,
  basenameGroups: Map<string, Set<string>>,
): Set<string> {
  const canonicalOwners = new Set([
    ...(idGroups.get(alias) ?? []),
    ...(basenameGroups.get(alias) ?? []),
  ]);
  canonicalOwners.delete(ownerPath);
  return canonicalOwners;
}

function collectAliasErrors(
  aliasGroups: Map<string, AliasOwner[]>,
  idGroups: Map<string, Set<string>>,
  basenameGroups: Map<string, Set<string>>,
  errors: string[],
): void {
  for (const [alias, owners] of aliasGroups) {
    const uniquePaths = [...new Set(owners.map((owner) => owner.relativePath))];
    const displayAlias = owners[0]?.alias ?? alias;

    if (uniquePaths.length > 1) {
      errors.push(
        `Conflicting alias "${displayAlias}": ${uniquePaths.toSorted().join(", ")}`,
      );
      continue;
    }

    const ownerPath = uniquePaths[0];
    const canonicalOwners = canonicalOwnersFor(
      alias,
      ownerPath,
      idGroups,
      basenameGroups,
    );
    if (canonicalOwners.size > 0) {
      errors.push(
        `${ownerPath}: alias "${displayAlias}" conflicts with note ${[...canonicalOwners].toSorted().join(", ")}`,
      );
    }
  }
}

export function validateContent(
  documents: ContentValidationDocument[],
): ContentValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const groups: ContentValidationGroups = {
    titles: new Map(),
    slugGroups: new Map(),
    basenameGroups: new Map(),
    idGroups: new Map(),
    aliasGroups: new Map(),
  };

  for (const document of documents) {
    collectDocument(document, groups, errors);
  }

  collectDuplicateTitleWarnings(groups.titles, warnings);
  collectDuplicateSlugErrors(groups.slugGroups, errors);
  collectAliasErrors(
    groups.aliasGroups,
    groups.idGroups,
    groups.basenameGroups,
    errors,
  );

  return { errors, warnings };
}
