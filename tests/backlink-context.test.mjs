import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { extractBacklinkContext } from "../src/lib/wiki/backlink-context.ts";
import {
  buildBacklinkDetailsMap,
  buildBacklinkMap,
} from "../src/lib/wiki/backlinks.ts";
import {
  extractWikiLinkOccurrences,
  extractWikiLinks,
} from "../src/lib/wiki/wiki-links.ts";

function makeEntry({
  id,
  title = id,
  body = "",
  aliases = [],
  updatedAt = "2026-01-01",
  slug,
}) {
  return {
    id,
    body,
    data: {
      title,
      description: `${title} summary`,
      aliases,
      tags: [],
      growthStage: "seedling",
      isPinned: false,
      updatedAt: new Date(updatedAt),
      ...(slug ? { slug } : {}),
    },
  };
}

describe("extractWikiLinkOccurrences", () => {
  it("preserves positions while ignoring code spans", () => {
    const markdown = "`[[skip]]` and [[notes/security|Security Notes]].";
    const occurrences = extractWikiLinkOccurrences(markdown);

    assert.deepEqual(extractWikiLinks(markdown), [
      { target: "notes/security", alias: "Security Notes" },
    ]);
    assert.equal(occurrences.length, 1);
    assert.equal(
      markdown.slice(
        occurrences[0].index,
        occurrences[0].index + occurrences[0].length,
      ),
      "[[notes/security|Security Notes]]",
    );
  });
});

describe("extractBacklinkContext", () => {
  it("extracts the sentence around a link and uses the alias as its label", () => {
    const markdown =
      "Intro sentence. See [[notes/security|Security Notes]] for details. Next sentence.";
    const [occurrence] = extractWikiLinkOccurrences(markdown);

    assert.equal(
      extractBacklinkContext(markdown, occurrence),
      "See Security Notes for details.",
    );
  });

  it("keeps punctuation adjacent to the link and stops at paragraph breaks", () => {
    const markdown =
      "First paragraph.\n\nRead ([[git-workflow]]).\n\nLast paragraph.";
    const [occurrence] = extractWikiLinkOccurrences(markdown);

    assert.equal(
      extractBacklinkContext(markdown, occurrence),
      "Read (git-workflow).",
    );
  });

  it("truncates long sentences around the link with ellipses", () => {
    const prefix = "word ".repeat(40).trim();
    const suffix = "tail ".repeat(40).trim();
    const markdown = `${prefix} [[target]] ${suffix}.`;
    const [occurrence] = extractWikiLinkOccurrences(markdown);
    const context = extractBacklinkContext(markdown, occurrence);

    assert.match(context, /^….* target .*…$/);
    assert.ok(context.length < 240);
  });
});

describe("buildBacklinkDetailsMap", () => {
  it("collects contextual mentions through ids and aliases", () => {
    const older = makeEntry({
      id: "notes/older",
      title: "Older Note",
      body: "Start here. Read [[target]] before continuing.",
      updatedAt: "2026-01-01",
    });
    const newer = makeEntry({
      id: "notes/newer",
      title: "Newer Note",
      body: [
        "A paragraph about [[shortcut|the shortcut]].",
        "Another paragraph with [[target]].",
        "A third mention of [[target]].",
      ].join("\n\n"),
      updatedAt: "2026-02-01",
    });
    const target = makeEntry({ id: "notes/target", aliases: ["shortcut"] });

    const details = buildBacklinkDetailsMap([older, newer, target]).get(
      "notes/target",
    );

    assert.deepEqual(
      details?.map((note) => note.id),
      ["notes/newer", "notes/older"],
    );
    assert.deepEqual(details?.[0].contexts, [
      "A paragraph about the shortcut.",
      "Another paragraph with target.",
    ]);
    assert.deepEqual(details?.[1].contexts, ["Read target before continuing."]);
  });

  it("keeps the same backlink targets as the plain backlink map", () => {
    const entries = [
      makeEntry({ id: "notes/target", aliases: ["shortcut"] }),
      makeEntry({ id: "notes/source", body: "[[shortcut]] and [[target]]" }),
      makeEntry({ id: "notes/self", body: "[[self]]", aliases: ["self"] }),
    ];
    const plain = buildBacklinkMap(entries);
    const detailed = buildBacklinkDetailsMap(entries);

    assert.deepEqual(
      detailed.get("notes/target")?.map((note) => note.id),
      plain.get("notes/target")?.map((note) => note.id),
    );
    assert.equal(detailed.has("notes/self"), false);
  });
});
