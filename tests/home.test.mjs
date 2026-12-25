import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import {
  buildCategorizedNotes,
  buildHomeSections,
} from "../src/lib/wiki/notes.ts";
import { filterVisibleEntries } from "../src/lib/wiki/visibility.ts";

function makeEntry({
  id,
  title = id,
  updatedAt,
  isPinned = false,
  draft = false,
  description = "",
}) {
  return {
    id,
    data: {
      title,
      description,
      growthStage: "seedling",
      updatedAt: new Date(updatedAt),
      isPinned,
      draft,
    },
  };
}

describe("buildHomeSections", () => {
  const entries = [
    makeEntry({ id: "index", updatedAt: "2026-03-01", isPinned: true }),
    makeEntry({ id: "notes/pinned", updatedAt: "2026-01-01", isPinned: true }),
    makeEntry({ id: "notes/new", updatedAt: "2026-02-01" }),
    makeEntry({ id: "projects/old", updatedAt: "2025-12-01" }),
  ];

  it("lists pinned notes and the five most recently updated notes", () => {
    const { pinned, recentlyUpdated } = buildHomeSections(entries);

    assert.deepEqual(
      pinned.map((note) => note.id),
      ["notes/pinned"],
    );
    assert.deepEqual(
      recentlyUpdated.map((note) => note.id),
      ["notes/new", "notes/pinned", "projects/old"],
    );
  });

  it("groups notes by category with newest notes first", () => {
    const categories = buildCategorizedNotes(entries);

    assert.deepEqual(
      categories.map((category) => category.name),
      ["notes", "overview", "projects"],
    );
    assert.deepEqual(
      categories[0].notes.map((note) => note.id),
      ["notes/new", "notes/pinned"],
    );
  });

  it("limits recently updated notes to five", () => {
    const manyEntries = Array.from({ length: 7 }, (_, index) =>
      makeEntry({
        id: `notes/note-${index}`,
        updatedAt: `2026-01-0${index + 1}`,
      }),
    );

    const { recentlyUpdated } = buildHomeSections(manyEntries);
    assert.equal(recentlyUpdated.length, 5);
    assert.equal(recentlyUpdated[0].id, "notes/note-6");
  });
});

describe("filterVisibleEntries", () => {
  const entries = [
    makeEntry({ id: "notes/public", updatedAt: "2026-01-01" }),
    makeEntry({ id: "notes/draft", updatedAt: "2026-01-02", draft: true }),
  ];

  it("hides drafts from public output", () => {
    assert.deepEqual(
      filterVisibleEntries(entries).map((entry) => entry.id),
      ["notes/public"],
    );
  });

  it("includes drafts when requested", () => {
    assert.equal(filterVisibleEntries(entries, true).length, 2);
  });
});
