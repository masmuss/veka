import type { APIRoute } from "astro";
import { buildRssFeed } from "@/lib/rss";
import { getVisibleWikiEntries } from "@/lib/wiki/content";
import { getNoteHref } from "@/lib/wiki/slug";
import { SITE } from "@/lib/site-config";

export const GET: APIRoute = async () => {
  const notes = (await getVisibleWikiEntries())
    .filter((entry) => entry.id !== "index")
    .toSorted(
      (a, b) => b.data.updatedAt.valueOf() - a.data.updatedAt.valueOf(),
    );

  const body = buildRssFeed({
    title: SITE.title,
    description: SITE.description,
    siteUrl: SITE.url,
    feedPath: "/rss.xml",
    items: notes.map((note) => ({
      title: note.data.title,
      link: new URL(getNoteHref(note), SITE.url).toString(),
      description: note.data.description ?? note.data.title,
      pubDate: note.data.updatedAt,
      categories: note.data.tags,
    })),
  });

  return new Response(body, {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
  });
};
