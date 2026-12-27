import fs from "node:fs";
import path from "node:path";
import { parseDate } from "./dates";
import { splitFrontmatter } from "./frontmatter";
import { normalizeNoteSlug, normalizeRedirectPath } from "./slug";

interface WikiDocument {
  id: string;
  relativePath: string;
  body: string;
  draft: boolean;
  aliases: string[];
  title: string;
  description: string;
  growthStage: "seedling" | "budding" | "evergreen";
  createdAt: Date | null;
  updatedAt: Date | null;
  slug?: string;
  redirectFrom: string[];
}

function isMarkdownFile(filePath: string): boolean {
  return /\.(md|mdx)$/.test(filePath);
}

function toPosix(filePath: string): string {
  return filePath.split(path.sep).join("/");
}

function readStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter(Boolean);
}

function readTrimmedString(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim();
}

function readGrowthStage(value: unknown): WikiDocument["growthStage"] {
  if (value === "budding") return value;
  if (value === "evergreen") return value;
  return "seedling";
}

function readSlug(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  return normalizeNoteSlug(value);
}

function readRedirects(value: unknown): string[] {
  const paths = readStringArray(value)
    .map(normalizeRedirectPath)
    .filter(Boolean);
  return Array.from(new Set(paths));
}

function readWikiDocument(contentRoot: string, file: string): WikiDocument {
  const relativePath = toPosix(file);
  const source = fs.readFileSync(path.join(contentRoot, file), "utf8");
  const { data, body } = splitFrontmatter(source);

  return {
    id: relativePath.replace(/\.(md|mdx)$/, ""),
    relativePath,
    body,
    draft: data.draft === true,
    aliases: readStringArray(data.aliases),
    title: readTrimmedString(data.title),
    description: readTrimmedString(data.description),
    growthStage: readGrowthStage(data.growthStage),
    createdAt: parseDate(data.createdAt),
    updatedAt: parseDate(data.updatedAt),
    slug: readSlug(data.slug),
    redirectFrom: readRedirects(data.redirectFrom),
  };
}

export function readWikiDocuments(contentRoot: string): WikiDocument[] {
  const files = fs
    .readdirSync(contentRoot, { recursive: true })
    .filter(
      (file): file is string =>
        typeof file === "string" && isMarkdownFile(file),
    )
    .toSorted((a, b) => a.localeCompare(b));

  return files.map((file) => readWikiDocument(contentRoot, file));
}
