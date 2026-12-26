import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { buildRssFeed, escapeXml } from "../src/lib/rss.ts";

describe("buildRssFeed", () => {
  it("builds a channel with absolute links, categories, and escaped text", () => {
    const feed = buildRssFeed({
      title: "Veka & Notes",
      description: "Living <notes>",
      siteUrl: "https://example.test/",
      feedPath: "/tag/astro/rss.xml",
      channelLink: "/tag/astro/",
      items: [
        {
          title: "Guide & Tips",
          link: "https://example.test/wiki/guide/",
          description: "A <guide>",
          pubDate: new Date("2026-07-06T00:00:00.000Z"),
          categories: ["astro", "guide"],
        },
      ],
    });

    assert.match(feed, /<title>Veka &amp; Notes<\/title>/);
    assert.match(feed, /<description>Living &lt;notes&gt;<\/description>/);
    assert.match(
      feed,
      /<atom:link href="https:\/\/example\.test\/tag\/astro\/rss\.xml" rel="self" type="application\/rss\+xml" \/>/,
    );
    assert.match(feed, /<link>https:\/\/example.test\/tag\/astro\/<\/link>/);
    assert.match(feed, /<link>https:\/\/example\.test\/wiki\/guide\/<\/link>/);
    assert.match(feed, /<pubDate>Mon, 06 Jul 2026 00:00:00 GMT<\/pubDate>/);
    assert.match(feed, /<category>astro<\/category>/);
    assert.match(feed, /<category>guide<\/category>/);
  });

  it("omits category lines when an item has no categories", () => {
    const feed = buildRssFeed({
      title: "Veka",
      description: "Notes",
      siteUrl: "https://example.test",
      feedPath: "rss.xml",
      items: [
        {
          title: "Note",
          link: "https://example.test/wiki/note/",
          description: "Description",
          pubDate: new Date("2026-01-01T00:00:00.000Z"),
        },
      ],
    });

    assert.doesNotMatch(feed, /<category>/);
    assert.match(feed, /<link>https:\/\/example\.test\/<\/link>/);
  });
});

describe("escapeXml", () => {
  it("escapes XML-sensitive characters", () => {
    assert.equal(
      escapeXml(`A & B <tag attr="x">'s`),
      "A &amp; B &lt;tag attr=&quot;x&quot;&gt;&apos;s",
    );
  });
});
