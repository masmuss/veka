import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import {
  addRecentSearch,
  parseRecentSearches,
  RECENT_SEARCHES_LIMIT,
} from "../src/lib/search/recent-searches.ts";
import {
  formatResultCount,
  isSafeResultUrl,
  normalizeResultUrl,
} from "../src/lib/search/search-results.ts";

function makeResult(url) {
  return {
    url,
    excerpt: "Excerpt",
    meta: { title: "Title" },
  };
}

describe("normalizeResultUrl", () => {
  it("removes dist and html suffixes and adds a trailing slash", () => {
    assert.equal(
      normalizeResultUrl(makeResult("/dist/wiki/notes/guide/index.html")).url,
      "/wiki/notes/guide/",
    );
    assert.equal(
      normalizeResultUrl(makeResult("/wiki/notes/guide.html")).url,
      "/wiki/notes/guide/",
    );
    assert.equal(
      normalizeResultUrl(makeResult("/wiki/notes/guide")).url,
      "/wiki/notes/guide/",
    );
  });
});

describe("isSafeResultUrl", () => {
  it("allows root-relative paths only", () => {
    assert.equal(isSafeResultUrl("/wiki/notes/guide/"), true);
    assert.equal(isSafeResultUrl("//evil.example/path"), false);
    assert.equal(isSafeResultUrl("https://evil.example/path"), false);
    assert.equal(isSafeResultUrl("/wiki\\evil/"), false);
  });
});

describe("recent searches", () => {
  it("parses valid stored queries, deduplicates, and ignores invalid data", () => {
    assert.deepEqual(parseRecentSearches(null), []);
    assert.deepEqual(parseRecentSearches("not json"), []);
    assert.deepEqual(parseRecentSearches('{"query":"auth"}'), []);
    assert.deepEqual(
      parseRecentSearches('["auth"," Auth ","", 42, "auth","cache"]'),
      ["auth", "cache"],
    );
  });

  it("adds queries to the front, deduplicates, and caps the list", () => {
    let searches = [];
    for (let index = 0; index < RECENT_SEARCHES_LIMIT + 2; index += 1) {
      searches = addRecentSearch(searches, `query-${index}`);
    }

    assert.equal(searches.length, RECENT_SEARCHES_LIMIT);
    assert.deepEqual(searches.slice(0, 2), [
      `query-${RECENT_SEARCHES_LIMIT + 1}`,
      `query-${RECENT_SEARCHES_LIMIT}`,
    ]);

    const updated = addRecentSearch(searches, " Query-2 ");
    assert.equal(updated[0], "Query-2");
    assert.equal(updated.length, RECENT_SEARCHES_LIMIT);
    assert.equal(
      updated.filter((item) => item.toLowerCase() === "query-2").length,
      1,
    );
  });
});

describe("formatResultCount", () => {
  it("shows the visible and total counts when results are truncated", () => {
    assert.equal(formatResultCount(10, 13), "Showing 10 of 13 results");
  });

  it("uses singular and plural labels for complete result sets", () => {
    assert.equal(formatResultCount(1, 1), "1 result found");
    assert.equal(formatResultCount(2, 2), "2 results found");
  });
});
