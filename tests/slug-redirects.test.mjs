import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { buildWikiRedirects } from "../src/lib/wiki/redirects.ts";
import {
  getNoteHref,
  getNoteSlug,
  getWikiHref,
  normalizeNoteSlug,
  normalizeRedirectPath,
} from "../src/lib/wiki/slug.ts";

describe("slug helpers", () => {
  it("normalizes note slugs and redirect paths", () => {
    assert.equal(
      normalizeNoteSlug(" /Guides/Setup Guide/ "),
      "guides/setup-guide",
    );
    assert.equal(normalizeRedirectPath("/wiki/Old-Guide.md/"), "old-guide");
    assert.equal(normalizeRedirectPath("wiki/legacy/path/"), "legacy/path");
  });

  it("uses frontmatter slug overrides for note hrefs", () => {
    const note = { id: "notes/security", data: { slug: "guides/security" } };

    assert.equal(getNoteSlug(note), "guides/security");
    assert.equal(getNoteHref(note), "/wiki/guides/security/");
    assert.equal(getNoteHref({ id: "index" }), "/wiki/");
    assert.equal(getWikiHref("custom"), "/wiki/custom/");
  });
});

describe("buildWikiRedirects", () => {
  it("builds redirects to effective slugs and normalizes sources", () => {
    const redirects = buildWikiRedirects([
      {
        id: "notes/security",
        slug: "guides/security",
        redirectFrom: ["/wiki/old-security/", "wiki/security-guide"],
      },
    ]);

    assert.deepEqual(redirects, [
      { from: "old-security", to: "/wiki/guides/security/" },
      { from: "security-guide", to: "/wiki/guides/security/" },
    ]);
  });

  it("skips redirects that collide with notes, categories, or other redirects", () => {
    const redirects = buildWikiRedirects([
      {
        id: "notes/security",
        redirectFrom: ["notes", "notes/other", "old"],
      },
      { id: "notes/other", redirectFrom: ["old", "notes/security"] },
    ]);

    assert.deepEqual(redirects, [{ from: "old", to: "/wiki/notes/security/" }]);
  });
});
