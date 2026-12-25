import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { visit } from "unist-util-visit";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function isMarkdownFile(file) {
  return (
    typeof file === "string" && (file.endsWith(".md") || file.endsWith(".mdx"))
  );
}

function normalizeTarget(target) {
  return target
    .trim()
    .replace(/\.(md|mdx)$/i, "")
    .replace(/^\/+/, "")
    .replace(/\s+/g, "-")
    .toLowerCase();
}

function slugifyHeading(heading) {
  return heading
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .replace(/\s+/g, "-");
}

/**
 * Builds a map of wiki filenames and full paths to their slugs.
 * E.g. "git-workflow" -> "notes/git-workflow",
 * "notes/git-workflow" -> "notes/git-workflow".
 */
function buildWikiLinksMap() {
  const wikiLinksMap = new Map();
  const duplicateBasenames = new Set();

  try {
    // Go up from src/lib/wiki to src/content/wiki
    const contentWikiPath = path.resolve(__dirname, "../../content/wiki");
    const wikiFiles = fs.readdirSync(contentWikiPath, { recursive: true });

    for (const file of wikiFiles) {
      if (!isMarkdownFile(file)) continue;

      const slug = file.replace(/\.(md|mdx)$/, "").replace(/\\/g, "/");
      const basename = normalizeTarget(slug.split("/").pop() ?? slug);
      const normalizedSlug = normalizeTarget(slug);

      const existingBasename = wikiLinksMap.get(basename);
      if (existingBasename && existingBasename !== slug) {
        duplicateBasenames.add(basename);
      }

      wikiLinksMap.set(normalizedSlug, slug);
      if (!wikiLinksMap.has(basename)) {
        wikiLinksMap.set(basename, slug);
      }
    }
  } catch (e) {
    console.warn("Failed to read wiki files for wikiLinksMap", e);
  }

  if (duplicateBasenames.size > 0) {
    console.warn(
      `Duplicate wiki basenames found (use path-qualified links for these): ${[...duplicateBasenames].join(", ")}`,
    );
  }

  return wikiLinksMap;
}

const wikiLinksMap = buildWikiLinksMap();
const wikiPermalinks = [...wikiLinksMap.keys()];

export const wikiLinkOptions = {
  permalinks: wikiPermalinks,
  aliasDivider: "|",
  pageResolver: (name) => {
    const target = name.split("#")[0];
    return [normalizeTarget(target)];
  },
  hrefTemplate: (permalink) => {
    const resolved = wikiLinksMap.get(permalink) || permalink;
    return resolved === "index" ? "/wiki/" : `/wiki/${resolved}/`;
  },
};

export function remarkWikiLinkAnchors() {
  return (tree) => {
    visit(tree, "wikiLink", (node) => {
      const rawValue = typeof node.value === "string" ? node.value : "";
      const [, ...headingParts] = rawValue.split("#");
      const heading = headingParts.join("#").trim();
      if (!heading || !node.data?.hProperties) return;

      const slug = slugifyHeading(heading);
      if (!slug) return;

      const href = String(node.data.hProperties.href ?? "");
      node.data.hProperties.href = `${href}#${slug}`;
    });
  };
}
