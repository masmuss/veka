import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import {
  formatCanonicalURL,
  normalizeDescription,
  normalizeTitle,
} from "../src/lib/seo.ts";

describe("normalizeTitle", () => {
  it("appends the site name when missing", () => {
    assert.equal(normalizeTitle("Notes", "Veka"), "Notes | Veka");
  });

  it("keeps titles that already contain the site name", () => {
    assert.equal(normalizeTitle("Veka Home", "Veka"), "Veka Home");
  });

  it("truncates long titles at a word boundary", () => {
    const result = normalizeTitle(
      "A very long note title about many things",
      "Veka",
    );
    assert.ok(result.length <= 60);
    assert.ok(result.endsWith(" | Veka"));
  });
});

describe("normalizeDescription", () => {
  it("falls back when description is missing", () => {
    const result = normalizeDescription(undefined, "Fallback description");
    assert.ok(result.startsWith("Fallback description"));
    assert.ok(result.length <= 160);
  });

  it("truncates descriptions over 160 characters", () => {
    const long = "word ".repeat(60);
    const result = normalizeDescription(long, "Fallback");
    assert.ok(result.length <= 160);
  });

  it("avoids double punctuation when padding short descriptions", () => {
    const result = normalizeDescription(
      "Deployment pipeline using GitHub Actions.",
      "Fallback",
    );

    assert.ok(
      result.startsWith("Deployment pipeline using GitHub Actions. A living"),
    );
    assert.ok(!result.includes(".."));
    assert.ok(result.length <= 160);
  });
});

describe("formatCanonicalURL", () => {
  it("normalizes empty and repeated trailing slashes", () => {
    assert.equal(
      formatCanonicalURL(new URL("https://example.com/notes/guide")),
      "https://example.com/notes/guide/",
    );
    assert.equal(
      formatCanonicalURL(new URL("https://example.com/notes/guide/")),
      "https://example.com/notes/guide/",
    );
  });

  it("removes hash fragments and keeps the query string", () => {
    assert.equal(
      formatCanonicalURL(new URL("https://example.com/a?ref=x#section")),
      "https://example.com/a/?ref=x",
    );
  });

  it("keeps the root path as a single slash", () => {
    assert.equal(
      formatCanonicalURL(new URL("https://example.com")),
      "https://example.com/",
    );
  });
});
