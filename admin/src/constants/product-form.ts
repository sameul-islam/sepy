export const MAX_PRODUCT_IMAGES = 250;

export const MAX_PRODUCT_VARIANTS = 1000;

export const MAX_POSSIBLE_VARIANT_COMBINATIONS = 1000;

export const VARIANT_PAGE_SIZE = 20;

export const PRODUCT_DRAFT_STORAGE_KEY = "sepy_admin_create_product_draft_v1";

export const PRODUCT_EDIT_DRAFT_STORAGE_PREFIX =
  "sepy_admin_edit_product_draft_v1";

export const PRODUCT_ACTIVITIES = [
  "Training",
  "Running",
  "Yoga & Studio",
  "Everyday Movement",
] as const;

export type ProductActivity = (typeof PRODUCT_ACTIVITIES)[number];

export const PRODUCT_ACTIVITY_SLUG_TO_LABEL = {
  training: "Training",
  running: "Running",
  "yoga-studio": "Yoga & Studio",
  "everyday-movement": "Everyday Movement",
} as const;

export type ProductActivitySlug = keyof typeof PRODUCT_ACTIVITY_SLUG_TO_LABEL;

export const PRODUCT_ACTIVITY_LABEL_TO_SLUG = {
  Training: "training",
  Running: "running",
  "Yoga & Studio": "yoga-studio",
  "Everyday Movement": "everyday-movement",
} as const satisfies Record<ProductActivity, ProductActivitySlug>;
