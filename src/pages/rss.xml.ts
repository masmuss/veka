import type { APIRoute } from "astro";
import { getVisibleWikiEntries } from "@/lib/wiki/content";
import { getNoteHref } from "@/lib/wiki/slug";
import { SITE } from "@/lib/site-config";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export const GET: APIRoute = async () => {
  const notes = (await getVisibleWikiEntries())
    .filter((entry) => entry.id !== "index")
    .toSorted(
      (a, b) => b.data.updatedAt.valueOf() - a.data.updatedAt.valueOf(),
    );

  const siteUrl = SITE.url.replace(/\/$/, "");
  const feedUrl = `${siteUrl}/rss.xml`;

  const items = notes
    .map((note) => {
      const link = `${siteUrl}${getNoteHref(note)}`;
      const description = note.data.description ?? note.data.title;
      const categories = note.data.tags
        .map((tag) => `      <category>${escapeXml(tag)}</category>`)
        .join("\n");

      return [
        "    <item>",
        `      <title>${escapeXml(note.data.title)}</title>`,
        `      <link>${escapeXml(link)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
        `      <description>${escapeXml(description)}</description>`,
        `      <pubDate>${note.data.updatedAt.toUTCString()}</pubDate>`,
        categories,
        "    </item>",
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n");

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(SITE.title)}</title>
    <link>${escapeXml(`${siteUrl}/`)}</link>
    <description>${escapeXml(SITE.description)}</description>
    <language>en</language>
    <atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>
`;

  return new Response(body, {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
  });
};
