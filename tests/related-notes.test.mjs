import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { buildBacklinkMap } from "../src/lib/wiki/backlinks.ts";
import { buildRelatedNotesMap } from "../src/lib/wiki/related-notes.ts";

function makeEntry({
  id,
  body = "",
  tags = [],
  updatedAt = "2026-01-01",
  slug,
}) {
  return {
    id,
    body,
    data: {
      title: id,
      tags,
      updatedAt: new Date(updatedAt),
      growthStage: "seedling",
      isPinned: false,
      ...(slug ? { slug } : {}),
    },
  };
}

describe("buildRelatedNotesMap", () => {
  it("ranks linked notes above shared-tag matches and excludes unrelated notes", () => {
    const current = makeEntry({ id: "notes/current", tags: ["astro"] });
    const tagged = makeEntry({
      id: "notes/tagged",
      tags: ["astro"],
      updatedAt: "2026-02-01",
    });
    const linked = makeEntry({
      id: "notes/linked",
      body: "[[current]]",
      tags: [],
      updatedAt: "2026-03-01",
    });
    const both = makeEntry({
      id: "notes/both",
      body: "[[current]]",
      tags: ["astro"],
      updatedAt: "2026-01-01",
    });
    const unrelated = makeEntry({ id: "notes/unrelated", tags: ["go"] });

    const entries = [current, tagged, linked, both, unrelated];
    const related = buildRelatedNotesMap(entries, buildBacklinkMap(entries));

    assert.deepEqual(
      related.get("notes/current")?.map((note) => note.id),
      ["notes/both", "notes/linked", "notes/tagged"],
    );
  });

  it("counts links in both directions as backlink signals", () => {
    const current = makeEntry({
      id: "notes/current",
      body: "[[outgoing-target]]",
    });
    const incomingTarget = makeEntry({
      id: "notes/incoming-target",
      body: "[[current]]",
    });
    const outgoingTarget = makeEntry({ id: "notes/outgoing-target" });

    const entries = [current, incomingTarget, outgoingTarget];
    const related = buildRelatedNotesMap(entries, buildBacklinkMap(entries));

    assert.deepEqual(
      related.get("notes/current")?.map((note) => note.id),
      ["notes/incoming-target", "notes/outgoing-target"],
    );
  });

  it("limits results and exposes the effective slug on summaries", () => {
    const current = makeEntry({ id: "notes/current", tags: ["astro"] });
    const candidates = Array.from({ length: 4 }, (_, index) =>
      makeEntry({
        id: `notes/note-${index}`,
        tags: ["astro"],
        updatedAt: `2026-01-0${index + 1}`,
        slug: `custom-${index}`,
      }),
    );

    const related = buildRelatedNotesMap(
      [current, ...candidates],
      new Map(),
      2,
    );
    const results = related.get("notes/current") ?? [];

    assert.equal(results.length, 2);
    assert.deepEqual(
      results.map((note) => note.slug),
      ["custom-3", "custom-2"],
    );
  });

  it("returns no related notes for unrelated entries and the wiki index", () => {
    const entries = [
      makeEntry({ id: "index", tags: ["astro"] }),
      makeEntry({ id: "notes/one", tags: ["astro"] }),
      makeEntry({ id: "notes/two", tags: ["go"] }),
    ];

    const related = buildRelatedNotesMap(entries, new Map());

    assert.deepEqual(related.get("index"), []);
    assert.deepEqual(related.get("notes/two"), []);
  });
});
