import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { buildNoteNavigation } from "../src/lib/wiki/navigation.ts";

function makeEntry(id, title = id, data = {}) {
  return {
    id,
    data: {
      title,
      description: "",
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

describe("buildNoteNavigation", () => {
  const entries = [
    makeEntry("index", "Wiki Home"),
    makeEntry("notes/security", "Security Best Practices"),
    makeEntry("notes/git-workflow", "Git Workflow"),
    makeEntry("architecture/ci-cd", "CI/CD Pipeline"),
    makeEntry("architecture/backend/auth", "Auth Flow"),
  ];

  it("builds previous and next links in sidebar traversal order", () => {
    const navigation = buildNoteNavigation(entries);
    const ci = navigation.get("architecture/ci-cd");
    const auth = navigation.get("architecture/backend/auth");
    const git = navigation.get("notes/git-workflow");
    const security = navigation.get("notes/security");

    assert.equal(navigation.has("index"), false);
    assert.equal(ci.previous, null);
    assert.equal(ci.next.id, "architecture/backend/auth");
    assert.equal(auth.previous.id, "architecture/ci-cd");
    assert.equal(auth.next.id, "notes/git-workflow");
    assert.equal(git.previous.id, "architecture/backend/auth");
    assert.equal(git.next.id, "notes/security");
    assert.equal(security.previous.id, "notes/git-workflow");
    assert.equal(security.next, null);
  });

  it("follows manual note and category order in the pager", () => {
    const orderedEntries = [
      makeEntry("index", "Wiki Home"),
      makeEntry("notes/security", "Security Best Practices", { order: 2 }),
      makeEntry("notes/git-workflow", "Git Workflow", { order: 1 }),
      makeEntry("architecture/ci-cd", "CI/CD Pipeline"),
      makeEntry("architecture/backend/auth", "Auth Flow"),
    ];
    const navigation = buildNoteNavigation(
      orderedEntries,
      new Map([
        ["notes", 1],
        ["architecture", 2],
      ]),
    );
    const sequence = [
      "notes/git-workflow",
      "notes/security",
      "architecture/ci-cd",
      "architecture/backend/auth",
    ];

    sequence.forEach((id, index) => {
      assert.equal(
        navigation.get(id).previous?.id ?? null,
        sequence[index - 1] ?? null,
      );
      assert.equal(
        navigation.get(id).next?.id ?? null,
        sequence[index + 1] ?? null,
      );
    });
  });
});
