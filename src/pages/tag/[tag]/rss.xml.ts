import type { APIRoute } from "astro";
import { buildRssFeed } from "@/lib/rss";
import { SITE } from "@/lib/site-config";
import { getTags } from "@/lib/wiki/get-tags";
import type { TagEntry } from "@/lib/wiki/tags";

interface TagFeedProps {
  entry: TagEntry;
}

export async function getStaticPaths() {
  const tags = await getTags();

  return tags.map((entry) => ({
    params: { tag: entry.tag },
    props: { entry },
  }));
}

export const GET: APIRoute<TagFeedProps> = ({ props }) => {
  const { entry } = props;
  const encodedTag = encodeURIComponent(entry.tag);
  const siteUrl = SITE.url.replace(/\/$/, "");
  const items = entry.items
    .toSorted((a, b) => b.updatedAt.valueOf() - a.updatedAt.valueOf())
    .map((item) => ({
      title: item.title,
      link: new URL(`/wiki/${item.slug}/`, SITE.url).toString(),
      description: item.description || item.title,
      pubDate: item.updatedAt,
      categories: [entry.tag],
    }));

  const body = buildRssFeed({
    title: `${SITE.title} - #${entry.tag}`,
    description: `Notes tagged #${entry.tag} in ${SITE.title}.`,
    siteUrl,
    feedPath: `/tag/${encodedTag}/rss.xml`,
    channelLink: `/tag/${encodedTag}/`,
    items,
  });

  return new Response(body, {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
  });
};
