import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { buildChangelog } from "../src/lib/wiki/changelog.ts";

function makeEntry({
  id,
  title = id,
  description,
  createdAt = "2026-01-01",
  updatedAt = createdAt,
  tags = [],
  growthStage = "seedling",
  slug,
}) {
  return {
    id,
    data: {
      title,
      description,
      createdAt: new Date(createdAt),
      updatedAt: new Date(updatedAt),
      tags,
      growthStage,
      ...(slug ? { slug } : {}),
    },
  };
}

describe("buildChangelog", () => {
  it("sorts published notes by update time and excludes the wiki index", () => {
    const entries = [
      makeEntry({ id: "index", updatedAt: "2026-04-01" }),
      makeEntry({ id: "notes/older", updatedAt: "2026-01-01" }),
      makeEntry({ id: "notes/newer", updatedAt: "2026-03-01" }),
    ];

    assert.deepEqual(
      buildChangelog(entries).map((entry) => entry.id),
      ["notes/newer", "notes/older"],
    );
  });

  it("marks notes as new when created and updated dates match", () => {
    const entries = [
      makeEntry({
        id: "notes/fresh",
        createdAt: "2026-03-01",
        updatedAt: "2026-03-01",
      }),
      makeEntry({
        id: "notes/revised",
        createdAt: "2026-01-01",
        updatedAt: "2026-03-01",
      }),
    ];

    const entriesBySlug = Object.fromEntries(
      buildChangelog(entries).map((entry) => [entry.id, entry]),
    );

    assert.equal(entriesBySlug["notes/fresh"].isNew, true);
    assert.equal(entriesBySlug["notes/revised"].isNew, false);
  });

  it("carries metadata and uses the effective slug", () => {
    const [entry] = buildChangelog([
      makeEntry({
        id: "notes/security",
        title: "Security",
        description: "Secure the app.",
        tags: ["security"],
        growthStage: "evergreen",
        slug: "guides/security",
      }),
    ]);

    assert.equal(entry.slug, "guides/security");
    assert.equal(entry.description, "Secure the app.");
    assert.deepEqual(entry.tags, ["security"]);
    assert.equal(entry.growthStage, "evergreen");
  });
});
