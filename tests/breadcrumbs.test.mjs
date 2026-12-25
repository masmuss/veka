import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { generateBreadcrumbs } from "../src/lib/wiki/generate-breadcrumbs.ts";

describe("generateBreadcrumbs", () => {
  it("links the wiki root and uses the note title for the current page", () => {
    assert.deepEqual(
      generateBreadcrumbs("/wiki/architecture/ci-cd/", "CI/CD Pipeline"),
      [
        { label: "Wiki", href: "/wiki/" },
        { label: "Architecture", current: false },
        { label: "CI/CD Pipeline", current: true },
      ],
    );
  });

  it("marks the wiki home as current", () => {
    assert.deepEqual(generateBreadcrumbs("/wiki/"), [
      { label: "Wiki", current: true },
    ]);
  });

  it("formats non-wiki path segments", () => {
    assert.deepEqual(generateBreadcrumbs("/tags/"), [
      { label: "Tags", current: true },
    ]);
  });
});
