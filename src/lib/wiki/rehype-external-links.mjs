import { visit } from "unist-util-visit";

const EXTERNAL_PROTOCOLS = new Set(["http:", "https:"]);
const EXTERNAL_ICON_CLASS = "external-link-icon";
const EXTERNAL_LINK_CLASS = "external-link";

function toClassList(value) {
  if (Array.isArray(value)) return value.filter(Boolean);
  if (typeof value === "string") return value.split(/\s+/).filter(Boolean);
  return [];
}

function isExternalHref(href, siteOrigin) {
  if (typeof href !== "string" || href.length === 0) return false;

  try {
    const url = new URL(href, siteOrigin);
    return (
      EXTERNAL_PROTOCOLS.has(url.protocol) &&
      url.origin !== new URL(siteOrigin).origin
    );
  } catch {
    return false;
  }
}

function addExternalIcon(node) {
  const children = node.children ?? (node.children = []);
  const hasIcon = children.some(
    (child) =>
      child.type === "element" &&
      toClassList(child.properties?.className).includes(EXTERNAL_ICON_CLASS),
  );

  if (hasIcon) return;

  children.push({
    type: "element",
    tagName: "span",
    properties: {
      className: [EXTERNAL_ICON_CLASS],
      ariaHidden: "true",
    },
    children: [],
  });
}

function updateExternalLink(node) {
  node.properties ??= {};

  const classes = toClassList(node.properties.className);
  if (!classes.includes(EXTERNAL_LINK_CLASS)) {
    node.properties.className = [...classes, EXTERNAL_LINK_CLASS];
  }

  const rel = toClassList(node.properties.rel);
  for (const token of ["noopener", "noreferrer"]) {
    if (!rel.includes(token)) rel.push(token);
  }
  node.properties.rel = rel;
  node.properties.target = "_blank";

  addExternalIcon(node);
}

export function rehypeExternalLinks({ siteOrigin }) {
  const origin = new URL(siteOrigin).origin;

  return (tree) => {
    visit(tree, "element", (node) => {
      if (node.tagName !== "a") return;

      const href = node.properties?.href;
      if (!isExternalHref(href, origin)) return;

      updateExternalLink(node);
    });
  };
}
