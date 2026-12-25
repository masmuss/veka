import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { validateWikiLinks } from "../src/lib/wiki/link-validation.ts";

function makeDocument(overrides) {
  return {
    id: "notes/guide",
    relativePath: "notes/guide.md",
    body: "",
    draft: false,
    aliases: [],
    ...overrides,
  };
}

describe("validateWikiLinks", () => {
  it("accepts links that resolve through an alias", () => {
    const result = validateWikiLinks([
      makeDocument({
        id: "notes/setup",
        relativePath: "notes/setup.md",
        aliases: ["installation"],
      }),
      makeDocument({ body: "See [[installation]]." }),
    ]);

    assert.deepEqual(result.errors, []);
    assert.deepEqual(result.warnings, []);
  });

  it("reports broken and ambiguous wiki links", () => {
    const result = validateWikiLinks([
      makeDocument({ id: "notes/apple", relativePath: "notes/apple.md" }),
      makeDocument({ id: "projects/apple", relativePath: "projects/apple.md" }),
      makeDocument({
        body: "[[missing]] and [[apple]]",
      }),
    ]);

    assert.equal(result.errors.length, 2);
    assert.match(result.errors[0], /broken wiki link \[\[missing\]\]/);
    assert.match(result.errors[1], /ambiguous wiki link \[\[apple\]\]/);
    assert.equal(result.warnings.length, 1);
    assert.match(result.warnings[0], /Duplicate basename "apple"/);
  });

  it("rejects published links that point to draft notes", () => {
    const result = validateWikiLinks([
      makeDocument({
        id: "notes/secret",
        relativePath: "notes/secret.md",
        draft: true,
      }),
      makeDocument({ body: "[[secret]]" }),
    ]);

    assert.deepEqual(result.errors, [
      "notes/guide.md: wiki link [[secret]] points to a draft note",
    ]);
  });

  it("allows draft notes to link to other drafts", () => {
    const result = validateWikiLinks([
      makeDocument({
        id: "notes/secret",
        relativePath: "notes/secret.md",
        draft: true,
      }),
      makeDocument({ body: "[[secret]]", draft: true }),
    ]);

    assert.deepEqual(result.errors, []);
  });

  it("accepts existing heading anchors and rejects missing ones", () => {
    const target = makeDocument({
      id: "notes/target",
      relativePath: "notes/target.md",
      body: "## Setup Steps\n\n```md\n## Fake Heading\n```\n",
    });

    const valid = validateWikiLinks([
      target,
      makeDocument({ body: "[[target#Setup Steps]]" }),
    ]);
    assert.deepEqual(valid.errors, []);

    const invalid = validateWikiLinks([
      target,
      makeDocument({ body: "[[target#Fake Heading]]" }),
    ]);
    assert.equal(invalid.errors.length, 1);
    assert.match(invalid.errors[0], /missing heading "Fake Heading"/);
  });
});
