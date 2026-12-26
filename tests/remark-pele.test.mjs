import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { remarkPele } from "../src/lib/wiki/remark-pele.mjs";

function code(lang, value) {
  return { type: "code", lang, value };
}

describe("remarkPele", () => {
  it("replaces mermaid code blocks with static SVG markup", () => {
    const tree = {
      type: "root",
      children: [code("mermaid", "flowchart LR\n  A[Write] --> B[Render]")],
    };

    remarkPele()(tree);

    const output = tree.children[0];
    assert.equal(output.type, "html");
    assert.match(output.value, /^<div class="pele-mermaid"><svg/);
    assert.match(output.value, /Write/);
    assert.match(output.value, /Render/);
    assert.doesNotMatch(output.value, /<script/i);
  });

  it("leaves other code blocks and empty mermaid blocks untouched", () => {
    const tree = {
      type: "root",
      children: [code("ts", "const x = 1;"), code("mermaid", "   ")],
    };

    remarkPele()(tree);

    assert.equal(tree.children[0].type, "code");
    assert.equal(tree.children[1].type, "code");
  });

  it("renders mermaid blocks nested inside other nodes", () => {
    const tree = {
      type: "root",
      children: [
        {
          type: "blockquote",
          children: [code("mermaid", "flowchart LR\n  A --> B")],
        },
      ],
    };

    remarkPele()(tree);

    assert.equal(tree.children[0].children[0].type, "html");
  });
});
