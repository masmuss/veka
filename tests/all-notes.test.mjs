import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { buildAllNotes } from "../src/lib/wiki/all-notes.ts";

function makeEntry(id, data = {}) {
  return {
    id,
    data: {
      title: id,
      description: `${id} description`,
      tags: [],
      growthStage: "seedling",
      updatedAt: new Date("2026-01-01"),
      isPinned: false,
      ...data,
    },
  };
}

describe("buildAllNotes", () => {
  it("lists published notes alphabetically and excludes the wiki index", () => {
    const index = buildAllNotes([
      makeEntry("index", { title: "Wiki Home" }),
      makeEntry("notes/security", { title: "Security" }),
      makeEntry("architecture/auth-flow", { title: "Authentication" }),
    ]);

    assert.deepEqual(
      index.notes.map((note) => note.title),
      ["Authentication", "Security"],
    );
    assert.equal(
      index.notes.find((note) => note.title === "Authentication")?.href,
      "/wiki/architecture/auth-flow/",
    );
  });

  it("collects humanized category filters and unique sorted tags", () => {
    const index = buildAllNotes([
      makeEntry("notes/security", { tags: ["security", "go"] }),
      makeEntry("architecture/auth-flow", { tags: ["auth", "security"] }),
      makeEntry("guides/testing", { tags: ["testing"] }),
    ]);

    assert.deepEqual(index.categories, [
      { slug: "architecture", label: "Architecture" },
      { slug: "guides", label: "Guides" },
      { slug: "notes", label: "Notes" },
    ]);
    assert.deepEqual(index.tags, ["auth", "go", "security", "testing"]);
  });

  it("uses the effective slug for hrefs and keeps note metadata", () => {
    const [note] = buildAllNotes([
      makeEntry("notes/security", {
        title: "Security",
        description: "Secure the wiki.",
        slug: "guides/security",
        category: "notes",
        tags: ["security"],
      }),
    ]).notes;

    assert.equal(note.href, "/wiki/guides/security/");
    assert.equal(note.description, "Secure the wiki.");
    assert.deepEqual(note.tags, ["security"]);
  });
});
