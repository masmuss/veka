export const GROWTH_STAGES = ["seedling", "budding", "evergreen"] as const;

export type GrowthStage = (typeof GROWTH_STAGES)[number];
