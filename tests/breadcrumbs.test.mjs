import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { generateBreadcrumbs } from "../src/lib/wiki/generate-breadcrumbs.ts";

describe("generateBreadcrumbs", () => {
  it("links the wiki root and category ancestors, using the note title last", () => {
    assert.deepEqual(
      generateBreadcrumbs("/wiki/architecture/ci-cd/", "CI/CD Pipeline"),
      [
        { label: "Wiki", href: "/wiki/" },
        { label: "Architecture", href: "/wiki/architecture/" },
        { label: "CI/CD Pipeline", current: true },
      ],
    );
  });

  it("links nested category ancestors", () => {
    assert.deepEqual(
      generateBreadcrumbs("/wiki/architecture/backend/auth/", "Auth Flow"),
      [
        { label: "Wiki", href: "/wiki/" },
        { label: "Architecture", href: "/wiki/architecture/" },
        { label: "Backend", href: "/wiki/architecture/backend/" },
        { label: "Auth Flow", current: true },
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
