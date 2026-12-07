export const MAX_PRODUCT_IMAGES = 250;

export const MAX_PRODUCT_VARIANTS = 1000;

export const MAX_POSSIBLE_VARIANT_COMBINATIONS = 1000;

export const VARIANT_PAGE_SIZE = 20;

export const PRODUCT_DRAFT_STORAGE_KEY = "sepy_admin_create_product_draft_v1";

export const PRODUCT_ACTIVITIES = [
  "Training",
  "Running",
  "Yoga & Studio",
  "Everyday Movement",
] as const;

export type ProductActivity = (typeof PRODUCT_ACTIVITIES)[number];
