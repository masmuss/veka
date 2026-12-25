import type { APIRoute } from "astro";
import { SITE } from "@/lib/site-config";

export const GET: APIRoute = () => {
  const sitemapUrl = new URL("/sitemap-index.xml", SITE.url).toString();
  const body = [
    "User-agent: *",
    "Allow: /",
    "",
    `Sitemap: ${sitemapUrl}`,
    "",
  ].join("\n");

  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
