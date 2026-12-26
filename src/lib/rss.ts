interface RssFeedItem {
  title: string;
  link: string;
  description: string;
  pubDate: Date;
  categories?: string[];
}

interface RssFeedOptions {
  title: string;
  description: string;
  siteUrl: string;
  feedPath: string;
  channelLink?: string;
  items: RssFeedItem[];
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function normalizePath(path: string): string {
  return path.startsWith("/") ? path : `/${path}`;
}

export function buildRssFeed(options: RssFeedOptions): string {
  const baseUrl = options.siteUrl.replace(/\/$/, "");
  const feedUrl = `${baseUrl}${normalizePath(options.feedPath)}`;
  const channelLink = `${baseUrl}${normalizePath(options.channelLink ?? "/")}`;

  const itemXml = options.items
    .map((item) => {
      const categories = (item.categories ?? [])
        .map((category) => `      <category>${escapeXml(category)}</category>`)
        .join("\n");

      return [
        "    <item>",
        `      <title>${escapeXml(item.title)}</title>`,
        `      <link>${escapeXml(item.link)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(item.link)}</guid>`,
        `      <description>${escapeXml(item.description)}</description>`,
        `      <pubDate>${item.pubDate.toUTCString()}</pubDate>`,
        categories,
        "    </item>",
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(options.title)}</title>
    <link>${escapeXml(channelLink)}</link>
    <description>${escapeXml(options.description)}</description>
    <language>en</language>
    <atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml" />
${itemXml}
  </channel>
</rss>
`;
}
