import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { rehypeExternalLinks } from "../src/lib/wiki/rehype-external-links.mjs";

const SITE_ORIGIN = "https://demo-veka.khoirul.me";

function link(href, properties = {}) {
  return {
    type: "element",
    tagName: "a",
    properties: { href, ...properties },
    children: [{ type: "text", value: "Link" }],
  };
}

function run(children) {
  const tree = { type: "root", children };
  rehypeExternalLinks({ siteOrigin: SITE_ORIGIN })(tree);
  return tree;
}

describe("rehypeExternalLinks", () => {
  it("annotates external links and appends an aria-hidden icon", () => {
    const tree = run([link("https://example.com/docs")]);
    const anchor = tree.children[0];

    assert.equal(anchor.properties.target, "_blank");
    assert.deepEqual(anchor.properties.rel, ["noopener", "noreferrer"]);
    assert.deepEqual(anchor.properties.className, ["external-link"]);
    assert.equal(anchor.children.length, 2);
    assert.deepEqual(anchor.children[1], {
      type: "element",
      tagName: "span",
      properties: {
        className: ["external-link-icon"],
        ariaHidden: "true",
      },
      children: [],
    });
  });

  it("leaves internal, hash, and same-origin links unchanged", () => {
    const tree = run([
      link("/wiki/notes/"),
      link("#section"),
      link(`${SITE_ORIGIN}/wiki/notes/`),
      link("//demo-veka.khoirul.me/wiki/notes/"),
    ]);

    for (const anchor of tree.children) {
      assert.equal(anchor.properties.target, undefined);
      assert.equal(anchor.properties.rel, undefined);
      assert.equal(anchor.properties.className, undefined);
      assert.equal(anchor.children.length, 1);
    }
  });

  it("ignores non-web protocols", () => {
    const tree = run([link("mailto:hello@example.com"), link("tel:+123")]);

    for (const anchor of tree.children) {
      assert.equal(anchor.properties.target, undefined);
      assert.equal(anchor.children.length, 1);
    }
  });

  it("preserves existing classes, rel tokens, and is idempotent", () => {
    const tree = run([
      link("https://example.com", {
        className: ["custom"],
        rel: "nofollow",
      }),
    ]);

    rehypeExternalLinks({ siteOrigin: SITE_ORIGIN })(tree);

    const anchor = tree.children[0];
    assert.deepEqual(anchor.properties.className, ["custom", "external-link"]);
    assert.deepEqual(anchor.properties.rel, [
      "nofollow",
      "noopener",
      "noreferrer",
    ]);
    assert.equal(anchor.children.length, 2);
  });
});
