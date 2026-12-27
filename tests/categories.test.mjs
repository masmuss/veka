import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { buildWikiCategories } from "../src/lib/wiki/categories.ts";

function makeEntry(id, title = id, data = {}) {
  return {
    id,
    data: {
      title,
      description: `${title} description`,
      tags: [],
      growthStage: "seedling",
      updatedAt: new Date("2026-01-01"),
      isPinned: false,
      draft: false,
      aliases: [],
      ...data,
    },
  };
}

describe("buildWikiCategories", () => {
  const entries = [
    makeEntry("index", "Wiki Home"),
    makeEntry("loose", "Root Note"),
    makeEntry("notes/security", "Security Best Practices"),
    makeEntry("notes/git-workflow", "Git Workflow"),
    makeEntry("architecture/ci-cd", "CI/CD Pipeline"),
    makeEntry("architecture/backend/auth", "Auth Flow"),
    makeEntry("architecture/backend/cache", "Cache Flow"),
  ];

  it("groups direct notes and computed counts per category", () => {
    const categories = buildWikiCategories(entries);
    const architecture = categories.find(
      (item) => item.slug === "architecture",
    );

    assert.deepEqual(
      architecture.notes.map((note) => note.title),
      ["CI/CD Pipeline"],
    );
    assert.deepEqual(
      architecture.children.map((child) => ({
        slug: child.slug,
        label: child.label,
        href: child.href,
        noteCount: child.noteCount,
      })),
      [
        {
          slug: "architecture/backend",
          label: "Backend",
          href: "/wiki/architecture/backend/",
          noteCount: 2,
        },
      ],
    );
    assert.equal(architecture.noteCount, 3);
  });

  it("sorts direct notes by title and categories by slug", () => {
    const categories = buildWikiCategories(entries);

    assert.deepEqual(
      categories.map((category) => category.slug),
      ["architecture", "architecture/backend", "notes"],
    );
    const notes = categories.find((category) => category.slug === "notes");
    assert.deepEqual(
      notes.notes.map((note) => note.title),
      ["Git Workflow", "Security Best Practices"],
    );
  });

  it("skips root notes and the wiki index", () => {
    const categories = buildWikiCategories(entries);

    assert.equal(
      categories.some((category) =>
        category.notes.some(
          (note) => note.id === "loose" || note.id === "index",
        ),
      ),
      false,
    );
  });

  it("orders notes and child categories manually with alphabetical fallback", () => {
    const orderedEntries = [
      makeEntry("architecture/notes/gamma", "Gamma"),
      makeEntry("architecture/notes/alpha", "Alpha", { order: 20 }),
      makeEntry("architecture/notes/beta", "Beta", { order: 10 }),
      makeEntry("architecture/basics/intro", "Intro"),
    ];
    const categories = buildWikiCategories(
      orderedEntries,
      new Map([
        ["architecture/notes", 2],
        ["architecture/basics", 1],
      ]),
    );
    const architecture = categories.find(
      (category) => category.slug === "architecture",
    );
    const notesCategory = categories.find(
      (category) => category.slug === "architecture/notes",
    );

    assert.deepEqual(
      architecture.children.map((child) => child.slug),
      ["architecture/basics", "architecture/notes"],
    );
    assert.deepEqual(
      notesCategory.notes.map((note) => note.title),
      ["Beta", "Alpha", "Gamma"],
    );
  });
});
