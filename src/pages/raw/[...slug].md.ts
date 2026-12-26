import fs from "node:fs";
import path from "node:path";
import type { APIRoute } from "astro";
import { getVisibleWikiEntries } from "@/lib/wiki/content";
import { getNoteSlug } from "@/lib/wiki/slug";
import type { WikiEntry } from "@/lib/wiki/types";

interface SourceProps {
  entry: WikiEntry;
}

export async function getStaticPaths() {
  const entries = await getVisibleWikiEntries();

  return entries.map((entry) => ({
    params: { slug: getNoteSlug(entry) },
    props: { entry },
  }));
}

export const GET: APIRoute<SourceProps> = ({ props }) => {
  const { entry } = props;

  if (!entry.filePath) {
    return new Response("Source not found", { status: 404 });
  }

  const source = fs.readFileSync(
    path.resolve(process.cwd(), entry.filePath),
    "utf8",
  );

  return new Response(source, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
    },
  });
};
