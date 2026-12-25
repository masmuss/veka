import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { defineCollection } from "astro:content";
import { GROWTH_STAGES } from "@/lib/wiki/types";

const wiki = defineCollection({
  loader: glob({
    pattern: "**/**/*.{md,mdx}",
    base: "./src/content/wiki",
  }),
  schema: z.object({
    title: z
      .string()
      .min(1, "title is required")
      .max(120, "title cannot exceed 120 characters"),
    description: z
      .string()
      .max(160, "description cannot exceed 160 characters for SEO")
      .optional(),
    createdAt: z.coerce.date(),
    updatedAt: z.coerce.date(),
    tags: z
      .array(z.string().trim().min(1))
      .default([])
      .transform((tags) => Array.from(new Set(tags))),
    isPinned: z.boolean().default(false),
    draft: z.boolean().default(false),
    aliases: z
      .array(z.string().trim().min(1))
      .default([])
      .transform((aliases) => Array.from(new Set(aliases))),
    growthStage: z.enum(GROWTH_STAGES).default("seedling"),
  }),
});

export const collections = {
  wiki,
};
