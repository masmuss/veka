import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { validateContent } from "../src/lib/wiki/content-validation.ts";

function makeDocument(overrides = {}) {
  return {
    id: "notes/guide",
    relativePath: "notes/guide.md",
    title: "Guide",
    createdAt: "2026-01-01",
    updatedAt: "2026-01-02",
    aliases: [],
    ...overrides,
  };
}

describe("validateContent", () => {
  it("accepts valid content metadata", () => {
    const result = validateContent([
      makeDocument(),
      makeDocument({
        id: "notes/other",
        relativePath: "notes/other.md",
        title: "Other",
      }),
    ]);

    assert.deepEqual(result, { errors: [], warnings: [] });
  });

  it("reports missing or reversed dates", () => {
    const result = validateContent([
      makeDocument({
        createdAt: "2026-03-01",
        updatedAt: "2026-02-01",
      }),
      makeDocument({
        id: "notes/missing",
        relativePath: "notes/missing.md",
        createdAt: null,
        updatedAt: "invalid",
      }),
    ]);

    assert.equal(result.errors.length, 3);
    assert.match(result.errors[0], /updatedAt \(2026-02-01\) is earlier/);
    assert.match(
      result.errors[1],
      /notes\/missing\.md: missing or invalid createdAt/,
    );
    assert.match(
      result.errors[2],
      /notes\/missing\.md: missing or invalid updatedAt/,
    );
  });

  it("reports duplicate and canonical alias conflicts", () => {
    const result = validateContent([
      makeDocument({
        id: "notes/one",
        relativePath: "notes/one.md",
        title: "One",
        aliases: ["shared"],
      }),
      makeDocument({
        id: "notes/two",
        relativePath: "notes/two.md",
        title: "Two",
        aliases: ["shared"],
      }),
      makeDocument({
        id: "notes/three",
        relativePath: "notes/three.md",
        title: "Three",
        aliases: ["two"],
      }),
    ]);

    assert.ok(
      result.errors.some(
        (error) =>
          error === 'Conflicting alias "shared": notes/one.md, notes/two.md',
      ),
    );
    assert.ok(
      result.errors.some(
        (error) =>
          error ===
          'notes/three.md: alias "two" conflicts with note notes/two.md',
      ),
    );
  });

  it("warns about duplicate titles and errors on duplicate slugs", () => {
    const result = validateContent([
      makeDocument({
        id: "notes/one",
        relativePath: "notes/one.md",
        title: "Same Title",
        slug: "shared-slug",
      }),
      makeDocument({
        id: "notes/two",
        relativePath: "notes/two.md",
        title: "same title",
        slug: "shared-slug",
      }),
    ]);

    assert.deepEqual(result.warnings, [
      'Duplicate title "Same Title": notes/one.md, notes/two.md',
    ]);
    assert.deepEqual(result.errors, [
      'Duplicate slug "shared-slug": notes/one.md, notes/two.md',
    ]);
  });
});
