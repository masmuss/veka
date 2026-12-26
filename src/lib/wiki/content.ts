import { getCollection } from "astro:content";
import { buildBacklinkMap } from "./backlinks";
import { buildChangelog, type ChangelogEntry } from "./changelog";
import {
  buildCategorizedNotes,
  buildHomeSections,
  type CategorizedNote,
  type HomeSections,
} from "./notes";
import type { WikiEntry } from "./types";
import { filterVisibleEntries } from "./visibility";

export async function getVisibleWikiEntries(): Promise<WikiEntry[]> {
  const entries = await getCollection("wiki");
  return filterVisibleEntries(entries, import.meta.env.DEV);
}

export async function getBacklinkMap(): Promise<Map<string, WikiEntry[]>> {
  return buildBacklinkMap(await getVisibleWikiEntries());
}

export async function getCategorizedNotes(): Promise<CategorizedNote[]> {
  return buildCategorizedNotes(await getVisibleWikiEntries());
}

export async function getHomeSections(): Promise<HomeSections> {
  return buildHomeSections(await getVisibleWikiEntries());
}

export async function getChangelog(): Promise<ChangelogEntry[]> {
  return buildChangelog(await getVisibleWikiEntries());
}
