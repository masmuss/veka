import { humanizeSegment } from "./labels";
import type { WikiEntry } from "./types";

export interface WikiTreeNode {
  kind: "note" | "category";
  label: string;
  href: string;
  children: Record<string, WikiTreeNode>;
}

function noteHref(note: WikiEntry): string {
  return note.id === "index" ? "/wiki/" : `/wiki/${note.id}/`;
}

function categoryHref(path: string): string {
  return `/wiki/${path}/`;
}

export function buildWikiTree(
  notes: WikiEntry[],
): Record<string, WikiTreeNode> {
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
              href: noteHref(note),
              children: {},
            }
          : {
              kind: "category",
              label: humanizeSegment(segment),
              href: categoryHref(path),
              children: {},
            };
      } else if (isFile) {
        existing.label = note.data.title;
        existing.href = noteHref(note);
      }

      currentLevel = currentLevel[segment].children;
    });
  }

  return root;
}
