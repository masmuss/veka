import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { buildWikiTree } from "../src/lib/wiki/nav-tree.ts";
import { sortTreeNodes } from "../src/lib/wiki/tree-utils.ts";

function makeEntry(id, title = id) {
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
    },
  };
}

describe("buildWikiTree", () => {
  const entries = [
    makeEntry("index", "Wiki Home"),
    makeEntry("notes/security", "Security Best Practices"),
    makeEntry("notes/git-workflow", "Git Workflow"),
    makeEntry("architecture/ci-cd", "CI/CD Pipeline"),
  ];

  it("builds folder nodes and note links from entry ids", () => {
    const root = buildWikiTree(entries);

    assert.equal(root.index.kind, "note");
    assert.equal(root.index.href, "/wiki/");
    assert.equal(root.notes.kind, "category");
    assert.equal(root.notes.href, "/wiki/notes/");
    assert.equal(root.notes.label, "Notes");
    assert.equal(root.notes.children.security.kind, "note");
    assert.equal(root.notes.children.security.href, "/wiki/notes/security/");
    assert.equal(root.notes.children.security.label, "Security Best Practices");
    assert.equal(root.architecture.children["ci-cd"].label, "CI/CD Pipeline");
  });

  it("sorts root files before folders and alphabetizes labels", () => {
    const root = buildWikiTree(entries);

    assert.deepEqual(sortTreeNodes(root), ["index", "architecture", "notes"]);
  });
});
