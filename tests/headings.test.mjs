import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import {
  extractHeadingSlugs,
  selectTocHeadings,
} from "../src/lib/wiki/headings.ts";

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

describe("selectTocHeadings", () => {
  it("keeps h2-h4 headings and skips generated footnote labels", () => {
    const headings = [
      { depth: 1, slug: "title", text: "Title" },
      { depth: 2, slug: "section", text: "Section" },
      { depth: 4, slug: "detail", text: "Detail" },
      { depth: 5, slug: "minor", text: "Minor" },
      { depth: 6, slug: "tiny", text: "Tiny" },
      { depth: 2, slug: "footnote-label", text: "Footnotes" },
    ];

    assert.deepEqual(
      selectTocHeadings(headings).map((heading) => heading.slug),
      ["section", "detail"],
    );
  });
});
