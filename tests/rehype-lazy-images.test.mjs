import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { rehypeLazyImages } from "../src/lib/wiki/rehype-lazy-images.mjs";

function image(properties = {}) {
  return { type: "element", tagName: "img", properties, children: [] };
}

describe("rehypeLazyImages", () => {
  it("adds lazy loading and async decoding to markdown images", () => {
    const tree = { type: "root", children: [image({ src: "/image.png" })] };
    rehypeLazyImages()(tree);

    assert.deepEqual(tree.children[0].properties, {
      src: "/image.png",
      loading: "lazy",
      decoding: "async",
    });
  });

  it("preserves explicit image loading and decoding values", () => {
    const tree = {
      type: "root",
      children: [
        image({ src: "/hero.png", loading: "eager", decoding: "sync" }),
      ],
    };
    rehypeLazyImages()(tree);

    assert.equal(tree.children[0].properties.loading, "eager");
    assert.equal(tree.children[0].properties.decoding, "sync");
  });

  it("ignores non-image elements", () => {
    const tree = {
      type: "root",
      children: [
        { type: "element", tagName: "p", properties: {}, children: [] },
      ],
    };
    rehypeLazyImages()(tree);

    assert.deepEqual(tree.children[0].properties, {});
  });
});
