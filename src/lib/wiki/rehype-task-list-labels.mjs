import { visit } from "unist-util-visit";

function textContent(node) {
  if (node.type === "text") return node.value ?? "";
  return (node.children ?? []).map(textContent).join("");
}

export function rehypeTaskListLabels() {
  return (tree) => {
    visit(tree, "element", (node, _index, parent) => {
      if (node.tagName !== "input" || node.properties?.type !== "checkbox") {
        return;
      }
      if (node.properties.ariaLabel) return;

      const label =
        parent?.type === "element" && parent.tagName === "li"
          ? textContent(parent).trim()
          : "";

      node.properties ??= {};
      node.properties.ariaLabel =
        label ||
        (node.properties.checked ? "Completed task" : "Incomplete task");
    });
  };
}
