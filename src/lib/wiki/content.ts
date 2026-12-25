import { getCollection, type CollectionEntry } from "astro:content";
import { buildBacklinkMap } from "./backlinks";
import {
  buildCategorizedNotes,
  buildHomeSections,
  type CategorizedNote,
  type HomeSections,
} from "./notes";
import { filterVisibleEntries } from "./visibility";

export type WikiEntry = CollectionEntry<"wiki">;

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
