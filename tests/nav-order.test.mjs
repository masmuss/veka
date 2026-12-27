import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "bun:test";
import {
  assertKnownCategoryPaths,
  collectCategoryPaths,
  findUnknownCategoryPaths,
  parseNavOrder,
} from "../src/lib/wiki/nav-order.ts";
import { readWikiNavOrder } from "../src/lib/wiki/nav-order-file.ts";

describe("parseNavOrder", () => {
  it("parses category paths mapped to integer orders", () => {
    const order = parseNavOrder({
      guides: 10,
      "guides/advanced": -2,
    });

    assert.equal(order.get("guides"), 10);
    assert.equal(order.get("guides/advanced"), -2);
  });

  it("rejects invalid shapes, paths, and order values", () => {
    assert.throws(() => parseNavOrder([]), /expected an object/);
    assert.throws(() => parseNavOrder({ Guides: 1 }), /invalid category path/);
    assert.throws(
      () => parseNavOrder({ "/guides": 1 }),
      /invalid category path/,
    );
    assert.throws(() => parseNavOrder({ guides: "1" }), /must be an integer/);
    assert.throws(() => parseNavOrder({ guides: 1.5 }), /must be an integer/);
  });
});

describe("category path validation", () => {
  it("collects nested category paths from note ids", () => {
    const paths = collectCategoryPaths([
      { id: "index" },
      { id: "guides" },
      { id: "guides/onboarding" },
      { id: "guides/advanced/testing" },
    ]);

    assert.deepEqual([...paths].toSorted(), ["guides", "guides/advanced"]);
  });

  it("reports unknown category paths", () => {
    const order = new Map([
      ["guides", 1],
      ["missing", 2],
    ]);
    const knownPaths = new Set(["guides"]);

    assert.deepEqual(findUnknownCategoryPaths(order, knownPaths), ["missing"]);
    assert.throws(
      () => assertKnownCategoryPaths(order, knownPaths),
      /unknown category path\(s\): missing/,
    );
  });
});

describe("readWikiNavOrder", () => {
  it("returns an empty map when the config file is absent", () => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), "veka-nav-order-"));
    try {
      assert.equal(readWikiNavOrder(directory).size, 0);
    } finally {
      fs.rmSync(directory, { recursive: true, force: true });
    }
  });

  it("reads _nav.json and reports invalid JSON", () => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), "veka-nav-order-"));
    try {
      fs.writeFileSync(
        path.join(directory, "_nav.json"),
        JSON.stringify({ guides: 10 }),
      );
      assert.equal(readWikiNavOrder(directory).get("guides"), 10);

      fs.writeFileSync(path.join(directory, "_nav.json"), "{");
      assert.throws(() => readWikiNavOrder(directory), /invalid JSON/);
    } finally {
      fs.rmSync(directory, { recursive: true, force: true });
    }
  });
});
