import { humanizeSegment } from "./labels";
import {
  assertKnownCategoryPaths,
  collectCategoryPaths,
  type WikiCategoryOrder,
} from "./nav-order";
import { getNoteHref } from "./slug";
import type { WikiEntry } from "./types";

export interface WikiTreeNode {
  kind: "note" | "category";
  label: string;
  href: string;
  order?: number;
  children: Record<string, WikiTreeNode>;
}

function categoryHref(path: string): string {
  return `/wiki/${path}/`;
}

export function buildWikiTree(
  notes: WikiEntry[],
  categoryOrder: WikiCategoryOrder = new Map(),
): Record<string, WikiTreeNode> {
  assertKnownCategoryPaths(categoryOrder, collectCategoryPaths(notes));
  const root: Record<string, WikiTreeNode> = {};

  for (const note of notes) {
    const segments = note.id.split("/");
    let currentLevel = root;

    segments.forEach((segment, index) => {
      const isFile = index === segments.length - 1;
      const path = segments.slice(0, index + 1).join("/");
      const existing = currentLevel[segment];

      if (!existing) {
        currentLevel[segment] = isFile
          ? {
              kind: "note",
              label: note.data.title,
              href: getNoteHref(note),
              order: note.data.order,
              children: {},
            }
          : {
              kind: "category",
              label: humanizeSegment(segment),
              href: categoryHref(path),
              order: categoryOrder.get(path),
              children: {},
            };
      } else if (isFile) {
        existing.label = note.data.title;
        existing.href = getNoteHref(note);
        existing.order = note.data.order;
      }

      currentLevel = currentLevel[segment].children;
    });
  }

  return root;
}
