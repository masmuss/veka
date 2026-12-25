import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { extractHeadingSlugs } from "../src/lib/wiki/headings.ts";

describe("extractHeadingSlugs", () => {
  it("ignores headings inside fenced code blocks", () => {
    const markdown = [
      "## Real Heading",
      "",
      "```md",
      "## Fake Heading",
      "```",
      "",
      "## Next Heading",
    ].join("\n");

    assert.deepEqual(extractHeadingSlugs(markdown), [
      "real-heading",
      "next-heading",
    ]);
  });

  it("uses unique suffixes for duplicate headings", () => {
    assert.deepEqual(extractHeadingSlugs("## Notes\n\n## Notes\n"), [
      "notes",
      "notes-1",
    ]);
  });

  it("ignores top-level h1 headings", () => {
    assert.deepEqual(extractHeadingSlugs("# Page Title\n\n## Section\n"), [
      "section",
    ]);
  });
});
