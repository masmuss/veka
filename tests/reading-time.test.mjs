import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { estimateReadingTime } from "../src/lib/wiki/reading-time.ts";

describe("estimateReadingTime", () => {
  it("returns at least one minute for empty or short notes", () => {
    assert.equal(estimateReadingTime(""), 1);
    assert.equal(estimateReadingTime("A short note."), 1);
  });

  it("rounds up based on 200 words per minute", () => {
    const words = Array.from({ length: 401 }, () => "word").join(" ");
    assert.equal(estimateReadingTime(words), 3);
  });
});
