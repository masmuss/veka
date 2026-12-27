import type { WikiTreeNode } from "./nav-tree";
import { compareManualOrder } from "./sort-order";

function isTreeNodeFolder(node: WikiTreeNode): boolean {
  return node.kind === "category";
}

function compareTreeNodes(a: WikiTreeNode, b: WikiTreeNode): number {
  const manual = compareManualOrder(a.order, b.order);
  if (manual !== null) return manual;

  const aIsFolder = isTreeNodeFolder(a);
  const bIsFolder = isTreeNodeFolder(b);

  if (!aIsFolder && bIsFolder) return -1;
  if (aIsFolder && !bIsFolder) return 1;

  return a.label.localeCompare(b.label);
}

export function sortTreeNodes(
  children: Record<string, WikiTreeNode>,
): string[] {
  return Object.keys(children).toSorted((a, b) =>
    compareTreeNodes(children[a], children[b]),
  );
}
