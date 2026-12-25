import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import {
  buildWikiIndex,
  extractWikiLinks,
  normalizeWikiTarget,
  resolveWikiTarget,
  slugifyHeading,
} from "../src/lib/wiki/wiki-links.ts";

describe("extractWikiLinks", () => {
  it("extracts plain, aliased, and heading links", () => {
    const links = extractWikiLinks(
      "See [[git-workflow]], [[security|Security Notes]], and [[guide#Setup Steps]].",
    );
    assert.deepEqual(links, [
      { target: "git-workflow" },
      { target: "security", alias: "Security Notes" },
      { target: "guide", heading: "Setup Steps" },
    ]);
  });

  it("ignores links inside code blocks and inline code", () => {
    const links = extractWikiLinks(
      "`[[inline]]`\n```md\n[[fenced]]\n```\nReal [[git-workflow]]",
    );
    assert.deepEqual(links, [{ target: "git-workflow" }]);
  });
});

describe("wiki target resolution", () => {
  const index = buildWikiIndex([
    "index",
    "notes/git-workflow",
    "notes/security",
    "notes/apple",
    "projects/apple",
  ]);

  it("normalizes spaces, case, extensions, and leading slashes", () => {
    assert.equal(
      normalizeWikiTarget(" /Notes/Git Workflow.MD "),
      "notes/git-workflow",
    );
  });

  it("resolves by full id and unique basename", () => {
    assert.equal(
      resolveWikiTarget("notes/security", index).id,
      "notes/security",
    );
    assert.equal(
      resolveWikiTarget("git-workflow", index).id,
      "notes/git-workflow",
    );
    assert.equal(
      resolveWikiTarget("Git Workflow", index).id,
      "notes/git-workflow",
    );
  });

  it("reports ambiguous duplicate basenames", () => {
    const result = resolveWikiTarget("apple", index);
    assert.equal(result.id, null);
    assert.deepEqual(result.ambiguous, ["notes/apple", "projects/apple"]);
  });

  it("returns null for broken links", () => {
    assert.deepEqual(resolveWikiTarget("missing", index), {
      id: null,
      ambiguous: [],
    });
  });

  it("resolves aliases and reports ambiguous aliases", () => {
    const aliasIndex = buildWikiIndex([
      { id: "notes/git-workflow", aliases: ["git"] },
      { id: "projects/roadmap", aliases: ["plan"] },
      { id: "notes/other", aliases: ["plan"] },
    ]);

    assert.equal(resolveWikiTarget("git", aliasIndex).id, "notes/git-workflow");
    assert.deepEqual(resolveWikiTarget("plan", aliasIndex), {
      id: null,
      ambiguous: ["projects/roadmap", "notes/other"],
    });
  });
});

describe("slugifyHeading", () => {
  it("creates stable lowercase slugs", () => {
    assert.equal(slugifyHeading("Setup Steps: Part 1!"), "setup-steps-part-1");
  });
});
