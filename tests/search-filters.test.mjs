import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import {
  buildSearchFilters,
  getSearchCategory,
} from "../src/lib/search/search-filters.ts";

function makeEntry(id, tags = []) {
  return { id, data: { tags } };
}

describe("getSearchCategory", () => {
  it("humanizes the top-level folder and skips root notes", () => {
    assert.equal(
      getSearchCategory({ id: "architecture/auth-flow" }),
      "Architecture",
    );
    assert.equal(
      getSearchCategory({ id: "architecture/decisions/0001" }),
      "Architecture",
    );
    assert.equal(getSearchCategory({ id: "index" }), null);
  });
});

describe("buildSearchFilters", () => {
  it("collects sorted unique categories and tags", () => {
    const filters = buildSearchFilters([
      makeEntry("notes/security", ["security", "go"]),
      makeEntry("architecture/ci-cd", ["ci-cd", "security"]),
      makeEntry("index", ["hub"]),
      makeEntry("guides/testing", ["testing"]),
    ]);

    assert.deepEqual(filters, {
      categories: ["Architecture", "Guides", "Notes"],
      tags: ["ci-cd", "go", "hub", "security", "testing"],
    });
  });
});
