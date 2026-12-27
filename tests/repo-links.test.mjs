import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { buildRepoLinks } from "../src/lib/wiki/repo-links.ts";

const REPO = { url: "https://github.com/example/wiki/", branch: "dev" };

describe("buildRepoLinks", () => {
  it("builds edit and history URLs for a source file", () => {
    assert.deepEqual(
      buildRepoLinks("src/content/wiki/guides/testing.md", REPO),
      {
        editHref:
          "https://github.com/example/wiki/edit/dev/src/content/wiki/guides/testing.md",
        historyHref:
          "https://github.com/example/wiki/commits/dev/src/content/wiki/guides/testing.md",
      },
    );
  });

  it("defaults the branch to main and encodes path segments", () => {
    const links = buildRepoLinks("src/content/wiki/notes/My Note.md", {
      url: "https://github.com/example/wiki",
    });

    assert.equal(
      links?.editHref,
      "https://github.com/example/wiki/edit/main/src/content/wiki/notes/My%20Note.md",
    );
    assert.equal(
      links?.historyHref,
      "https://github.com/example/wiki/commits/main/src/content/wiki/notes/My%20Note.md",
    );
  });

  it("returns null when the file path or repository is missing", () => {
    assert.equal(buildRepoLinks(undefined, REPO), null);
    assert.equal(buildRepoLinks("src/content/wiki/a.md", undefined), null);
    assert.equal(buildRepoLinks("src/content/wiki/a.md", { url: "   " }), null);
  });
});
