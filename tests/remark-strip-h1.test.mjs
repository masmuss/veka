import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { fromMarkdown } from "mdast-util-from-markdown";
import { remarkStripContentH1 } from "../src/lib/wiki/remark-strip-h1.mjs";

describe("remarkStripContentH1", () => {
  it("removes top-level h1 headings while keeping lower-level headings", () => {
    const tree = fromMarkdown("# Page Title\n\nIntro\n\n## Section\n");
    remarkStripContentH1()(tree);

    assert.deepEqual(
      tree.children.map((node) => node.type),
      ["paragraph", "heading"],
    );
    assert.equal(tree.children[1].depth, 2);
  });

  it("removes multiple top-level h1 headings", () => {
    const tree = fromMarkdown("# One\n\n## Keep\n\n# Two\n");
    remarkStripContentH1()(tree);

    const h1s = tree.children.filter(
      (node) => node.type === "heading" && node.depth === 1,
    );
    assert.equal(h1s.length, 0);
  });
});
