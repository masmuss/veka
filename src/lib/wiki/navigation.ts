import { buildWikiTree, type WikiTreeNode } from "./nav-tree";
import { toNoteSummary, type NoteSummary } from "./notes";
import { sortTreeNodes } from "./tree-utils";
import type { WikiEntry } from "./types";

export interface NoteNavigation {
  previous: NoteSummary | null;
  next: NoteSummary | null;
}

function noteHref(note: WikiEntry): string {
  return note.id === "index" ? "/wiki/" : `/wiki/${note.id}/`;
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
): Map<string, NoteNavigation> {
  const entriesByHref = new Map(
    entries.map((entry) => [noteHref(entry), entry]),
  );
  const ordered = flattenNotes(buildWikiTree(entries), entriesByHref);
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
