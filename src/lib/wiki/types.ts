import type { CollectionEntry } from "astro:content";

export type WikiEntry = CollectionEntry<"wiki">;

export const GROWTH_STAGES = ["seedling", "budding", "evergreen"] as const;

export type GrowthStage = (typeof GROWTH_STAGES)[number];
