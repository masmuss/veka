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

export function validateContent(
  documents: ContentValidationDocument[],
): ContentValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const titles = new Map<string, { label: string; paths: Set<string> }>();
  const slugGroups = new Map<string, Set<string>>();
  const basenameGroups = new Map<string, Set<string>>();
  const idGroups = new Map<string, Set<string>>();
  const aliasGroups = new Map<string, AliasOwner[]>();

  for (const document of documents) {
    const title = document.title?.trim() ?? "";
    if (title) {
      const key = title.toLowerCase();
      const existing = titles.get(key);
      if (existing) {
        existing.paths.add(document.relativePath);
      } else {
        titles.set(key, {
          label: title,
          paths: new Set([document.relativePath]),
        });
      }
    }

    addGroupValue(slugGroups, effectiveSlug(document), document.relativePath);
    addGroupValue(
      idGroups,
      normalizeWikiTarget(document.id),
      document.relativePath,
    );
    addGroupValue(
      basenameGroups,
      basenameOf(document.id),
      document.relativePath,
    );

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

    const normalizedId = normalizeWikiTarget(document.id);
    const ownBasename = basenameOf(document.id);
    const seenAliases = new Set<string>();

    for (const rawAlias of document.aliases) {
      const alias = normalizeWikiTarget(rawAlias);
      if (!alias || alias === normalizedId || alias === ownBasename) continue;
      if (seenAliases.has(alias)) continue;
      seenAliases.add(alias);

      const owners = aliasGroups.get(alias) ?? [];
      owners.push({ relativePath: document.relativePath, alias: rawAlias });
      aliasGroups.set(alias, owners);
    }
  }

  for (const { label, paths } of titles.values()) {
    if (paths.size > 1) {
      warnings.push(
        `Duplicate title "${label}": ${[...paths].toSorted().join(", ")}`,
      );
    }
  }

  for (const [slug, paths] of slugGroups) {
    if (paths.size > 1) {
      errors.push(
        `Duplicate slug "${slug}": ${[...paths].toSorted().join(", ")}`,
      );
    }
  }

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
    const canonicalOwners = new Set([
      ...(idGroups.get(alias) ?? []),
      ...(basenameGroups.get(alias) ?? []),
    ]);
    canonicalOwners.delete(ownerPath);

    if (canonicalOwners.size > 0) {
      errors.push(
        `${ownerPath}: alias "${displayAlias}" conflicts with note ${[...canonicalOwners].toSorted().join(", ")}`,
      );
    }
  }

  return { errors, warnings };
}
