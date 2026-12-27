import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Root } from "mdast";
import type { Node } from "unist";
import { visit } from "unist-util-visit";
import { readWikiDocuments } from "./wiki-files";
import { getWikiHref } from "./slug";
import {
  buildWikiIndex,
  normalizeWikiTarget,
  resolveWikiTarget,
  slugifyHeading,
} from "./wiki-links";

interface WikiLinkNode {
  value?: unknown;
  data?: {
    hProperties?: Record<string, unknown> & {
      href?: unknown;
    };
  };
}

function isWikiLinkNode(node: Node): node is Node & WikiLinkNode {
  return node.type === "wikiLink";
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "../../..");
const contentWikiPath = process.env.VEKA_CONTENT_DIR
  ? path.resolve(projectRoot, process.env.VEKA_CONTENT_DIR)
  : path.resolve(__dirname, "../../content/wiki");
const documents = readWikiDocuments(contentWikiPath);
const wikiIndex = buildWikiIndex(
  documents.map(({ id, aliases }) => ({ id, aliases })),
);
const slugById = new Map(
  documents.map(({ id, slug }) => [
    normalizeWikiTarget(id),
    slug ?? normalizeWikiTarget(id),
  ]),
);
const previewMetadata = new Map(
  documents
    .filter((document) => !document.draft && document.title)
    .map((document) => [
      normalizeWikiTarget(document.id),
      {
        title: document.title,
        description: document.description,
        growthStage: document.growthStage,
      },
    ]),
);

export const wikiLinkOptions = {
  permalinks: [...wikiIndex.ids],
  aliasDivider: "|",
  pageResolver: (name: string) => {
    const target = name.split("#")[0];
    const resolution = resolveWikiTarget(target, wikiIndex);
    return [resolution.id ?? normalizeWikiTarget(target)];
  },
  hrefTemplate: (permalink: string) => {
    return getWikiHref(slugById.get(permalink) ?? permalink);
  },
};

function attachPreviewMetadata(
  rawValue: string,
  properties: Record<string, unknown>,
) {
  const target = rawValue.split("|")[0].split("#")[0].trim();
  const resolution = resolveWikiTarget(target, wikiIndex);
  const metadata = resolution.id
    ? previewMetadata.get(resolution.id)
    : undefined;
  if (!metadata) return;

  properties["data-wiki-preview-title"] = metadata.title;
  if (metadata.description) {
    properties["data-wiki-preview-description"] = metadata.description;
  }
  properties["data-wiki-preview-stage"] = metadata.growthStage;
}

function attachHeadingAnchor(
  rawValue: string,
  properties: Record<string, unknown>,
) {
  const [, ...headingParts] = rawValue.split("#");
  const heading = headingParts.join("#").trim();
  if (!heading) return;

  const slug = slugifyHeading(heading);
  if (!slug) return;

  const href = typeof properties.href === "string" ? properties.href : "";
  properties.href = `${href}#${slug}`;
}

function readRawNodeValue(node: WikiLinkNode): string {
  if (typeof node.value !== "string") return "";
  return node.value;
}

function applyWikiLinkMetadata(node: Node & WikiLinkNode) {
  const properties = node.data?.hProperties;
  if (!properties) return;
  const rawValue = readRawNodeValue(node);
  attachPreviewMetadata(rawValue, properties);
  attachHeadingAnchor(rawValue, properties);
}

export function remarkWikiLinkAnchors() {
  return (tree: Root) => {
    visit(tree, (node) => {
      if (isWikiLinkNode(node)) applyWikiLinkMetadata(node);
    });
  };
}
