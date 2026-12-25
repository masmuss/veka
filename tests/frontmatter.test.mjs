import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { splitFrontmatter } from "../src/lib/wiki/frontmatter.ts";

describe("splitFrontmatter", () => {
  it("extracts frontmatter data and leaves the markdown body", () => {
    const source = [
      "---",
      'title: "Guide"',
      "draft: true",
      "aliases:",
      "  - installation",
      "---",
      "",
      "# Guide",
      "",
    ].join("\n");

    const { data, body } = splitFrontmatter(source);

    assert.equal(data.draft, true);
    assert.deepEqual(data.aliases, ["installation"]);
    assert.equal(body, "\n# Guide\n");
  });

  it("returns the original source when frontmatter is absent", () => {
    assert.deepEqual(splitFrontmatter("# Guide"), {
      data: {},
      body: "# Guide",
    });
  });
});
