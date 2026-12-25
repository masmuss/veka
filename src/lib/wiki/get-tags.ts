import { getVisibleWikiEntries } from "./content";
import { buildTags, type TagEntry } from "./tags";

export async function getTags(): Promise<TagEntry[]> {
  return buildTags(await getVisibleWikiEntries());
}
