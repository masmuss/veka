import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { rehypeTaskListLabels } from "../src/lib/wiki/rehype-task-list-labels.mjs";

function taskInput(properties = {}) {
  return {
    type: "element",
    tagName: "input",
    properties: { type: "checkbox", checked: true, ...properties },
    children: [],
  };
}

describe("rehypeTaskListLabels", () => {
  it("labels task list checkboxes with their item text", () => {
    const tree = {
      type: "root",
      children: [
        {
          type: "element",
          tagName: "li",
          properties: { className: ["task-list-item"] },
          children: [taskInput(), { type: "text", value: " Completed task" }],
        },
      ],
    };

    rehypeTaskListLabels()(tree);

    const input = tree.children[0].children[0];
    assert.equal(input.properties.ariaLabel, "Completed task");
  });

  it("uses a fallback label, preserves explicit labels, and ignores other inputs", () => {
    const tree = {
      type: "root",
      children: [
        {
          type: "element",
          tagName: "li",
          properties: {},
          children: [taskInput({ checked: false })],
        },
        {
          type: "element",
          tagName: "li",
          properties: {},
          children: [taskInput({ ariaLabel: "Explicit" })],
        },
        {
          type: "element",
          tagName: "input",
          properties: { type: "text" },
          children: [],
        },
      ],
    };

    rehypeTaskListLabels()(tree);

    assert.equal(
      tree.children[0].children[0].properties.ariaLabel,
      "Incomplete task",
    );
    assert.equal(tree.children[1].children[0].properties.ariaLabel, "Explicit");
    assert.equal(tree.children[2].properties.ariaLabel, undefined);
  });
});
