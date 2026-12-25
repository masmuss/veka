export function remarkStripContentH1() {
  return (tree) => {
    if (!Array.isArray(tree.children)) return;
    tree.children = tree.children.filter(
      (node) => !(node.type === "heading" && node.depth === 1),
    );
  };
}
