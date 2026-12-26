import { visit } from "unist-util-visit";

function textContent(node) {
  if (node.type === "text") return node.value ?? "";
  return (node.children ?? []).map(textContent).join("");
}

function isTaskCheckbox(node) {
  return node.tagName === "input" && node.properties?.type === "checkbox";
}

function fallbackLabel(node) {
  return node.properties.checked ? "Completed task" : "Incomplete task";
}

function resolveTaskLabel(node, parent) {
  const itemText =
    parent?.type === "element" && parent.tagName === "li"
      ? textContent(parent).trim()
      : "";
  return itemText || fallbackLabel(node);
}

export function rehypeTaskListLabels() {
  return (tree) => {
    visit(tree, "element", (node, _index, parent) => {
      if (!isTaskCheckbox(node) || node.properties.ariaLabel) return;
      node.properties.ariaLabel = resolveTaskLabel(node, parent);
    });
  };
}
