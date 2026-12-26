import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { buildTags } from "../src/lib/wiki/tags.ts";

function makeEntry({ id, tags = [], description = "", updatedAt }) {
  return {
    id,
    data: {
      title: id,
      description,
      tags,
      growthStage: "seedling",
      updatedAt: new Date(updatedAt),
    },
  };
}

describe("buildTags", () => {
  const entries = [
    makeEntry({ id: "index", tags: ["home"], updatedAt: "2026-01-01" }),
    makeEntry({
      id: "notes/one",
      tags: ["astro", "guide"],
      description: "First note",
      updatedAt: "2026-01-02",
    }),
    makeEntry({
      id: "notes/two",
      tags: ["astro"],
      updatedAt: "2026-01-03",
    }),
  ];

  it("excludes index and counts tags across notes", () => {
    assert.deepEqual(
      buildTags(entries).map(({ tag, count }) => ({ tag, count })),
      [
        { tag: "astro", count: 2 },
        { tag: "guide", count: 1 },
      ],
    );
  });

  it("keeps note metadata in tag items", () => {
    const guide = buildTags(entries).find((entry) => entry.tag === "guide");
    assert.deepEqual(guide.items, [
      {
        id: "notes/one",
        slug: "notes/one",
        title: "notes/one",
        description: "First note",
        growthStage: "seedling",
        updatedAt: new Date("2026-01-02"),
        isPinned: false,
      },
    ]);
  });

  it("handles notes without tags", () => {
    assert.deepEqual(
      buildTags([makeEntry({ id: "notes/empty", updatedAt: "2026-01-01" })]),
      [],
    );
  });
});
