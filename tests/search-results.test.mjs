import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import {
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
