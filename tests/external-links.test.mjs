import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import {
  classifyExternalStatus,
  extractExternalUrls,
  isIgnoredExternalUrl,
} from "../src/lib/wiki/external-links.ts";

describe("extractExternalUrls", () => {
  it("extracts unique URLs outside code fences and inline code", () => {
    const markdown = [
      "See [Pele](https://pele.run/) and https://example.org/docs.",
      "Inline `https://ignored.test`",
      "```md",
      "https://ignored-too.test",
      "```",
      "![Image](https://placehold.co/600x400)",
      "Duplicate https://pele.run/",
    ].join("\n");

    assert.deepEqual(extractExternalUrls(markdown), [
      "https://example.org/docs",
      "https://pele.run/",
      "https://placehold.co/600x400",
    ]);
  });

  it("supports longer fences and tilde fences", () => {
    const markdown = [
      "````md",
      "```mermaid",
      "https://ignored.test",
      "```",
      "````",
      "~~~",
      "https://also-ignored.test",
      "~~~",
      "https://kept.test",
    ].join("\n");

    assert.deepEqual(extractExternalUrls(markdown), ["https://kept.test"]);
  });
});

describe("isIgnoredExternalUrl", () => {
  it("ignores same-origin, local, and placeholder hosts", () => {
    const origin = "https://demo-veka.khoirul.me";

    assert.equal(isIgnoredExternalUrl(`${origin}/wiki/`, origin), true);
    assert.equal(
      isIgnoredExternalUrl("https://example.com/page", origin),
      true,
    );
    assert.equal(
      isIgnoredExternalUrl("https://placehold.co/600x400", origin),
      true,
    );
    assert.equal(isIgnoredExternalUrl("http://localhost:4321/", origin), true);
    assert.equal(isIgnoredExternalUrl("https://pele.run/", origin), false);
  });
});

describe("classifyExternalStatus", () => {
  it("distinguishes ok, blocked, and broken responses", () => {
    assert.equal(classifyExternalStatus(200), "ok");
    assert.equal(classifyExternalStatus(301), "ok");
    assert.equal(classifyExternalStatus(403), "blocked");
    assert.equal(classifyExternalStatus(429), "blocked");
    assert.equal(classifyExternalStatus(404), "broken");
    assert.equal(classifyExternalStatus(500), "broken");
  });
});
