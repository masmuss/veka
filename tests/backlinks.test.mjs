import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { buildBacklinkMap } from "../src/lib/wiki/backlinks.ts";

function makeEntry({ id, body = "", aliases = [], updatedAt = new Date() }) {
  return {
    id,
    body,
    data: {
      title: id,
      aliases,
      updatedAt,
      growthStage: "seedling",
      isPinned: false,
    },
  };
}

describe("buildBacklinkMap", () => {
  it("collects backlinks through ids and aliases, sorted by update time", () => {
    const older = makeEntry({
      id: "notes/older",
      body: "[[target]]",
      updatedAt: new Date("2026-01-01"),
    });
    const newer = makeEntry({
      id: "notes/newer",
      body: "[[shortcut]]",
      updatedAt: new Date("2026-02-01"),
    });
    const target = makeEntry({ id: "notes/target", aliases: ["shortcut"] });

    const backlinks = buildBacklinkMap([older, newer, target]);
    const linked = backlinks.get("notes/target") ?? [];

    assert.deepEqual(
      linked.map((entry) => entry.id),
      ["notes/newer", "notes/older"],
    );
  });

  it("ignores self-links and duplicate links to the same target", () => {
    const target = makeEntry({
      id: "notes/target",
      body: "[[target]] [[self]]",
      aliases: ["self"],
    });

    const backlinks = buildBacklinkMap([target]);
    assert.equal(backlinks.get("notes/target"), undefined);
  });
});
