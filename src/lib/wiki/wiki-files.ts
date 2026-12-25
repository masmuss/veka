import fs from "node:fs";
import path from "node:path";
import { splitFrontmatter } from "./frontmatter";

export interface WikiDocument {
  id: string;
  relativePath: string;
  body: string;
  draft: boolean;
  aliases: string[];
}

function isMarkdownFile(filePath: string): boolean {
  return /\.(md|mdx)$/.test(filePath);
}

function toPosix(filePath: string): string {
  return filePath.split(path.sep).join("/");
}

function readAliases(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((alias): alias is string => typeof alias === "string")
    .map((alias) => alias.trim())
    .filter(Boolean);
}

export function readWikiDocuments(contentRoot: string): WikiDocument[] {
  const files = fs
    .readdirSync(contentRoot, { recursive: true })
    .filter(
      (file): file is string =>
        typeof file === "string" && isMarkdownFile(file),
    )
    .toSorted((a, b) => a.localeCompare(b));

  return files.map((file) => {
    const relativePath = toPosix(file);
    const source = fs.readFileSync(path.join(contentRoot, file), "utf8");
    const { data, body } = splitFrontmatter(source);

    return {
      id: relativePath.replace(/\.(md|mdx)$/, ""),
      relativePath,
      body,
      draft: data.draft === true,
      aliases: readAliases(data.aliases),
    };
  });
}
