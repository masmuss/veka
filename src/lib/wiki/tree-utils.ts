import type { WikiTreeNode } from "./nav-tree";

function isTreeNodeFolder(node: WikiTreeNode): boolean {
  return Object.keys(node.children).length > 0;
}

export function sortTreeNodes(
  children: Record<string, WikiTreeNode>,
): string[] {
  return Object.keys(children).toSorted((a, b) => {
    const nodeA = children[a];
    const nodeB = children[b];
    const aIsFolder = isTreeNodeFolder(nodeA);
    const bIsFolder = isTreeNodeFolder(nodeB);

    if (!aIsFolder && bIsFolder) return -1;
    if (aIsFolder && !bIsFolder) return 1;

    return nodeA.label.localeCompare(nodeB.label);
  });
}
