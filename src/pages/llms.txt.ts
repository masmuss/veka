import type { APIRoute } from "astro";
import { getVisibleWikiEntries } from "@/lib/wiki/content";
import { getNoteHref } from "@/lib/wiki/slug";
import { SITE } from "@/lib/site-config";

export const GET: APIRoute = async () => {
  const notes = (await getVisibleWikiEntries())
    .filter((entry) => entry.id !== "index")
    .toSorted((a, b) => a.id.localeCompare(b.id));

  const siteUrl = SITE.url.replace(/\/$/, "");
  const lines = [
    `# ${SITE.title}`,
    "",
    `> ${SITE.description}`,
    "",
    "## Notes",
    "",
    ...notes.map((note) => {
      const description = note.data.description
        ? `: ${note.data.description}`
        : "";
      return `- [${note.data.title}](${siteUrl}${getNoteHref(note)})${description}`;
    }),
    "",
  ];

  return new Response(lines.join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
