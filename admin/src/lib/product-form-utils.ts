import type {
  CategoryResponse,
  ProductDraft,
  ProductEditDraft,
  VariantCombination,
  VariantDraft,
} from "@/types/product-form";

import {
  MAX_PRODUCT_VARIANTS,
  MAX_POSSIBLE_VARIANT_COMBINATIONS,
  PRODUCT_ACTIVITIES,
} from "@/constants/product-form";

function isCategoryResponse(value: unknown): value is CategoryResponse {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  if (
    !("success" in value) ||
    value.success !== true ||
    !("data" in value) ||
    typeof value.data !== "object" ||
    value.data === null ||
    !("categories" in value.data) ||
    !Array.isArray(value.data.categories)
  ) {
    return false;
  }

  return value.data.categories.every(
    (category: unknown) =>
      typeof category === "object" &&
      category !== null &&
      "_id" in category &&
      typeof category._id === "string" &&
      /^[a-f\d]{24}$/i.test(category._id) &&
      "name" in category &&
      typeof category.name === "string" &&
      "slug" in category &&
      typeof category.slug === "string" &&
      "isActive" in category &&
      typeof category.isActive === "boolean",
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidHighlights(value: unknown): boolean {
  return (
    Array.isArray(value) &&
    value.length <= 8 &&
    value.every((item) => typeof item === "string" && item.length <= 180)
  );
}

function isValidProductDetails(value: unknown): boolean {
  if (!isRecord(value)) return false;

  return (
    typeof value.material === "string" &&
    value.material.length <= 160 &&
    typeof value.fit === "string" &&
    value.fit.length <= 120 &&
    Array.isArray(value.careInstructions) &&
    value.careInstructions.length <= 12 &&
    value.careInstructions.every(
      (item) => typeof item === "string" && item.length <= 240,
    ) &&
    Array.isArray(value.activity) &&
    value.activity.length <= PRODUCT_ACTIVITIES.length &&
    value.activity.every(
      (item) =>
        typeof item === "string" &&
        PRODUCT_ACTIVITIES.includes(
          item as (typeof PRODUCT_ACTIVITIES)[number],
        ),
    )
  );
}

function isValidProductSeo(value: unknown): boolean {
  if (!isRecord(value)) return false;

  return (
    typeof value.title === "string" &&
    value.title.length <= 70 &&
    typeof value.description === "string" &&
    value.description.length <= 170
  );
}

function isProductDraft(value: unknown): value is ProductDraft {
  if (typeof value !== "object" || value === null) return false;

  const draft = value as Record<string, unknown>;

  if (
    draft.version !== 1 ||
    typeof draft.name !== "string" ||
    typeof draft.slug !== "string" ||
    typeof draft.slugManuallyEdited !== "boolean" ||
    typeof draft.description !== "string" ||
    typeof draft.category !== "string" ||
    typeof draft.audience !== "string" ||
    typeof draft.status !== "string" ||
    typeof draft.newColor !== "string" ||
    typeof draft.newSize !== "string" ||
    !Array.isArray(draft.images) ||
    !Array.isArray(draft.colors) ||
    !Array.isArray(draft.sizes) ||
    typeof draft.variantDrafts !== "object" ||
    draft.variantDrafts === null ||
    Array.isArray(draft.variantDrafts)
  ) {
    return false;
  }

  const MAX_IMAGES = 250;
  const MAX_COLORS = 60;
  const MAX_SIZES = 40;

  if (
    draft.images.length > MAX_IMAGES ||
    draft.colors.length > MAX_COLORS ||
    draft.sizes.length > MAX_SIZES ||
    Object.keys(draft.variantDrafts).length >
      MAX_POSSIBLE_VARIANT_COMBINATIONS ||
    Math.max(1, draft.colors.length) * Math.max(1, draft.sizes.length) >
      MAX_POSSIBLE_VARIANT_COMBINATIONS
  ) {
    return false;
  }

  if (
    draft.name.length > 160 ||
    draft.slug.length > 180 ||
    draft.description.length > 10000 ||
    draft.newColor.length > 60 ||
    draft.newSize.length > 40 ||
    !["women", "men", "unisex"].includes(draft.audience) ||
    !["draft", "active", "archived"].includes(draft.status)
  ) {
    return false;
  }

  const draftColors = draft.colors as string[];

  const validImages = draft.images.every(
    (image) =>
      typeof image === "object" &&
      image !== null &&
      !Array.isArray(image) &&
      typeof image.url === "string" &&
      image.url.length <= 2048 &&
      typeof image.alt === "string" &&
      image.alt.length <= 200 &&
      typeof image.color === "string" &&
      (image.color === "" || draftColors.includes(image.color)) &&
      (image.publicId === undefined ||
        (typeof image.publicId === "string" &&
          image.publicId.length > 0 &&
          image.publicId.length <= 255)) &&
      (image.width === undefined ||
        (Number.isSafeInteger(image.width) && image.width > 0)) &&
      (image.height === undefined ||
        (Number.isSafeInteger(image.height) && image.height > 0)),
  );

  const validColors =
    draft.colors.every(
      (color) =>
        typeof color === "string" &&
        color.length > 0 &&
        color === color.trim().toLowerCase(),
    ) && new Set(draft.colors).size === draft.colors.length;

  const validSizes =
    draft.sizes.every(
      (size) =>
        typeof size === "string" &&
        size.length > 0 &&
        size === size.trim().toUpperCase(),
    ) && new Set(draft.sizes).size === draft.sizes.length;

  const validVariants = Object.entries(draft.variantDrafts).every(
    ([key, variant]) => {
      if (
        typeof variant !== "object" ||
        variant === null ||
        typeof variant.sku !== "string" ||
        variant.sku.length > 64 ||
        typeof variant.price !== "string" ||
        variant.price.length > 32 ||
        typeof variant.compareAtPrice !== "string" ||
        variant.compareAtPrice.length > 32 ||
        (variant.weightGrams !== undefined &&
          (typeof variant.weightGrams !== "string" ||
            variant.weightGrams.length > 16 ||
            (variant.weightGrams !== "" &&
              (!/^\d+$/.test(variant.weightGrams) ||
                !Number.isSafeInteger(Number(variant.weightGrams)) ||
                Number(variant.weightGrams) < 1)))) ||
        typeof variant.stock !== "string" ||
        variant.stock.length > 16 ||
        typeof variant.enabled !== "boolean"
      ) {
        return false;
      }

      try {
        const combination: unknown = JSON.parse(key);

        if (
          !Array.isArray(combination) ||
          combination.length !== 2 ||
          typeof combination[0] !== "string" ||
          typeof combination[1] !== "string" ||
          JSON.stringify(combination) !== key
        ) {
          return false;
        }

        const [color, size] = combination;

        const validColor =
          color === "" ||
          (color.length <= 60 &&
            color.length > 0 &&
            color === color.trim().toLowerCase());

        const validSize =
          size === "" ||
          (size.length <= 40 &&
            size.length > 0 &&
            size === size.trim().toUpperCase());

        return validColor && validSize;
      } catch {
        return false;
      }
    },
  );

  const validMerchandising =
    (draft.highlights === undefined || isValidHighlights(draft.highlights)) &&
    (draft.details === undefined || isValidProductDetails(draft.details)) &&
    (draft.seo === undefined || isValidProductSeo(draft.seo)) &&
    (draft.isFeatured === undefined || typeof draft.isFeatured === "boolean") &&
    (draft.featuredOrder === undefined ||
      (typeof draft.featuredOrder === "string" &&
        draft.featuredOrder.length <= 16));

  return (
    validImages &&
    validColors &&
    validSizes &&
    validVariants &&
    validMerchandising
  );
}

export function isProductEditDraft(value: unknown): value is ProductEditDraft {
  if (!isProductDraft(value)) {
    return false;
  }

  const candidate = value as ProductDraft & {
    productId?: unknown;
    baseFingerprint?: unknown;
  };

  return (
    typeof candidate.productId === "string" &&
    typeof candidate.baseFingerprint === "string"
  );
}

function generateSlug(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 180);
}

function buildVariantCombinations(
  colors: string[],
  sizes: string[],
): VariantCombination[] {
  const result: VariantCombination[] = [];

  if (colors.length > 0 && sizes.length > 0) {
    for (const color of colors) {
      for (const size of sizes) {
        result.push({
          key: JSON.stringify([color, size]),
          color,
          size,
        });
      }
    }
  } else if (colors.length > 0) {
    for (const color of colors) {
      result.push({
        key: JSON.stringify([color, ""]),
        color,
        size: "",
      });
    }
  } else if (sizes.length > 0) {
    for (const size of sizes) {
      result.push({
        key: JSON.stringify(["", size]),
        color: "",
        size,
      });
    }
  } else {
    result.push({
      key: JSON.stringify(["", ""]),
      color: "",
      size: "",
    });
  }

  return result;
}

function ensureVariantDrafts(
  combinations: VariantCombination[],
  existingDrafts: Record<string, VariantDraft>,
  slug: string,
  enableNewVariants = true,
): Record<string, VariantDraft> {
  const next = { ...existingDrafts };

  let enabledCount = 0;

  const usedSkus = new Set(
    Object.values(next)
      .map((variant) => variant.sku.trim().toUpperCase())
      .filter(Boolean),
  );

  // Keep at most MAX_PRODUCT_VARIANTS existing variants enabled.
  for (const combination of combinations) {
    const existingVariant = next[combination.key];

    if (!existingVariant?.enabled) {
      continue;
    }

    if (enabledCount >= MAX_PRODUCT_VARIANTS) {
      next[combination.key] = {
        ...existingVariant,
        enabled: false,
      };
    } else {
      enabledCount++;
    }
  }

  for (const combination of combinations) {
    if (next[combination.key]) {
      continue;
    }

    const skuParts = [slug, combination.color, combination.size]
      .filter(Boolean)
      .map((value) =>
        value
          .trim()
          .toUpperCase()
          .replace(/[^A-Z0-9]+/g, "-")
          .replace(/^-|-$/g, ""),
      );

    const skuBase = skuParts.join("-") || "PRODUCT";

    let sku = "";

    do {
      const suffix = crypto.randomUUID().toUpperCase();

      sku = `${skuBase.slice(0, 27)}-${suffix}`;
    } while (usedSkus.has(sku));

    usedSkus.add(sku);

    const enabled = enableNewVariants && enabledCount < MAX_PRODUCT_VARIANTS;

    next[combination.key] = {
      sku,
      price: "",
      costPrice: "",
      compareAtPrice: "",
      weightGrams: "",
      stock: "0",
      enabled,
    };

    if (enabled) {
      enabledCount++;
    }
  }

  return next;
}

export {
  isCategoryResponse,
  isProductDraft,
  generateSlug,
  buildVariantCombinations,
  ensureVariantDrafts,
};
