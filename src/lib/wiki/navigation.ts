import { buildWikiTree, type WikiTreeNode } from "./nav-tree";
import type { WikiCategoryOrder } from "./nav-order";
import { toNoteSummary, type NoteSummary } from "./notes";
import { getNoteHref } from "./slug";
import { sortTreeNodes } from "./tree-utils";
import type { WikiEntry } from "./types";

export interface NoteNavigation {
  previous: NoteSummary | null;
  next: NoteSummary | null;
}

function flattenNotes(
  nodes: Record<string, WikiTreeNode>,
  entriesByHref: Map<string, WikiEntry>,
): WikiEntry[] {
  const ordered: WikiEntry[] = [];

  for (const key of sortTreeNodes(nodes)) {
    const node = nodes[key];
    if (node.kind === "note") {
      const entry = entriesByHref.get(node.href);
      if (entry && entry.id !== "index") ordered.push(entry);
    } else {
      ordered.push(...flattenNotes(node.children, entriesByHref));
    }
  }

  return ordered;
}

export function buildNoteNavigation(
  entries: WikiEntry[],
  categoryOrder: WikiCategoryOrder = new Map(),
): Map<string, NoteNavigation> {
  const entriesByHref = new Map(
    entries.map((entry) => [getNoteHref(entry), entry]),
  );
  const ordered = flattenNotes(
    buildWikiTree(entries, categoryOrder),
    entriesByHref,
  );
  const navigation = new Map<string, NoteNavigation>();

  ordered.forEach((entry, index) => {
    const previousEntry = ordered[index - 1];
    const nextEntry = ordered[index + 1];

    navigation.set(entry.id, {
      previous: previousEntry ? toNoteSummary(previousEntry) : null,
      next: nextEntry ? toNoteSummary(nextEntry) : null,
    });
  });

  return navigation;
}
