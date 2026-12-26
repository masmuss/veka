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
    hProperties?: {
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

export function remarkWikiLinkAnchors() {
  return (tree: Root) => {
    visit(tree, (node) => {
      if (!isWikiLinkNode(node)) return;

      const rawValue = typeof node.value === "string" ? node.value : "";
      const [, ...headingParts] = rawValue.split("#");
      const heading = headingParts.join("#").trim();
      const properties = node.data?.hProperties;
      if (!heading || !properties) return;

      const slug = slugifyHeading(heading);
      if (!slug) return;

      const href = typeof properties.href === "string" ? properties.href : "";
      properties.href = `${href}#${slug}`;
    });
  };
}
