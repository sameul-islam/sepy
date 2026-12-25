import { PRODUCT_ACTIVITY_SLUG_TO_LABEL } from "@/constants/product-form";

import type {
  AdminProduct,
  AdminProductVariant,
  ProductDetailsResponse,
  EditableProductForm,
} from "@/types/product-edit";

import type { ProductImage, VariantDraft } from "@/types/product-form";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) && value.every((item) => typeof item === "string")
  );
}

function isValidDetails(value: unknown): boolean {
  if (value === undefined) return true;
  if (!isRecord(value)) return false;

  const validActivities = Object.keys(PRODUCT_ACTIVITY_SLUG_TO_LABEL);

  return (
    (value.material === undefined || typeof value.material === "string") &&
    (value.fit === undefined || typeof value.fit === "string") &&
    (value.careInstructions === undefined ||
      (isStringArray(value.careInstructions) &&
        value.careInstructions.length <= 12)) &&
    (value.activity === undefined ||
      (Array.isArray(value.activity) &&
        value.activity.every(
          (item) => typeof item === "string" && validActivities.includes(item),
        )))
  );
}

function isValidSeo(value: unknown): boolean {
  if (value === undefined) return true;
  if (!isRecord(value)) return false;

  return (
    (value.title === undefined || typeof value.title === "string") &&
    (value.description === undefined || typeof value.description === "string")
  );
}

function isValidVariant(value: unknown): value is AdminProductVariant {
  if (!isRecord(value)) return false;

  return (
    typeof value._id === "string" &&
    /^[a-f\d]{24}$/i.test(value._id) &&
    typeof value.sku === "string" &&
    value.sku.length > 0 &&
    (value.size === undefined || typeof value.size === "string") &&
    (value.color === undefined || typeof value.color === "string") &&
    typeof value.price === "number" &&
    Number.isFinite(value.price) &&
    value.price > 0 &&
    (value.costPrice === undefined ||
      (typeof value.costPrice === "number" &&
        Number.isFinite(value.costPrice) &&
        Number.isSafeInteger(Math.round(value.costPrice * 100)) &&
        Math.abs(value.costPrice * 100 - Math.round(value.costPrice * 100)) <
          1e-8 &&
        value.costPrice >= 0)) &&
    (value.compareAtPrice === undefined ||
      value.compareAtPrice === null ||
      (typeof value.compareAtPrice === "number" &&
        Number.isFinite(value.compareAtPrice) &&
        value.compareAtPrice > value.price)) &&
    (value.weightGrams === undefined ||
      (typeof value.weightGrams === "number" &&
        Number.isSafeInteger(value.weightGrams) &&
        value.weightGrams > 0)) &&
    typeof value.stock === "number" &&
    Number.isSafeInteger(value.stock) &&
    value.stock >= 0 &&
    typeof value.isActive === "boolean"
  );
}

function isValidProductOptions(value: unknown): boolean {
  if (!isRecord(value)) return false;

  const { colors, sizes } = value;

  return (
    Array.isArray(colors) &&
    colors.length <= 60 &&
    colors.every(
      (color) =>
        typeof color === "string" &&
        color.length > 0 &&
        color.length <= 60 &&
        color === color.trim().toLowerCase(),
    ) &&
    new Set(colors).size === colors.length &&
    Array.isArray(sizes) &&
    sizes.length <= 40 &&
    sizes.every(
      (size) =>
        typeof size === "string" &&
        size.length > 0 &&
        size.length <= 40 &&
        size === size.trim().toUpperCase(),
    ) &&
    new Set(sizes).size === sizes.length &&
    Math.max(1, colors.length) * Math.max(1, sizes.length) <= 1000
  );
}

function isValidProduct(value: unknown): value is AdminProduct {
  if (!isRecord(value)) return false;

  const category = value.category;

  if (
    typeof value._id !== "string" ||
    !/^[a-f\d]{24}$/i.test(value._id) ||
    typeof value.name !== "string" ||
    typeof value.slug !== "string" ||
    typeof value.description !== "string" ||
    !isRecord(category) ||
    typeof category._id !== "string" ||
    typeof category.name !== "string" ||
    typeof category.slug !== "string" ||
    typeof category.isActive !== "boolean" ||
    !["women", "men", "unisex"].includes(String(value.audience)) ||
    !["draft", "active", "archived"].includes(String(value.status)) ||
    !Array.isArray(value.images) ||
    value.images.length < 1 ||
    value.images.length > 250 ||
    !value.images.every(
      (image) =>
        isRecord(image) &&
        typeof image.url === "string" &&
        image.url.length > 0 &&
        typeof image.alt === "string" &&
        (image.color === undefined || typeof image.color === "string") &&
        (image.publicId === undefined || typeof image.publicId === "string") &&
        (image.width === undefined ||
          (typeof image.width === "number" &&
            Number.isSafeInteger(image.width) &&
            image.width >= 1)) &&
        (image.height === undefined ||
          (typeof image.height === "number" &&
            Number.isSafeInteger(image.height) &&
            image.height >= 1)),
    ) ||
    (value.isFeatured !== undefined && typeof value.isFeatured !== "boolean") ||
    (value.featuredOrder !== undefined &&
      (typeof value.featuredOrder !== "number" ||
        !Number.isSafeInteger(value.featuredOrder) ||
        value.featuredOrder < 0)) ||
    (value.highlights !== undefined &&
      (!isStringArray(value.highlights) || value.highlights.length > 8)) ||
    !isValidDetails(value.details) ||
    !isValidSeo(value.seo) ||
    (value.options !== undefined && !isValidProductOptions(value.options)) ||
    !Array.isArray(value.variants) ||
    value.variants.length < 1 ||
    value.variants.length > 1000 ||
    !value.variants.every(isValidVariant)
  ) {
    return false;
  }

  return true;
}

export function isProductDetailsResponse(
  value: unknown,
): value is ProductDetailsResponse {
  return (
    isRecord(value) &&
    value.success === true &&
    "data" in value &&
    isValidProduct(value.data)
  );
}

export function mapProductToEditableForm(
  product: AdminProduct,
): EditableProductForm {
  const colors = product.options
    ? [...product.options.colors]
    : [
        ...new Set(
          product.variants
            .map((variant) => variant.color ?? "")
            .filter(Boolean),
        ),
      ];

  const sizes = product.options
    ? [...product.options.sizes]
    : [
        ...new Set(
          product.variants.map((variant) => variant.size ?? "").filter(Boolean),
        ),
      ];
  const variantDrafts: Record<string, VariantDraft> = {};

  for (const variant of product.variants) {
    const color = variant.color ?? "";
    const size = variant.size ?? "";
    const key = JSON.stringify([color, size]);

    if (variantDrafts[key]) {
      throw new Error(
        "Product contains duplicate variant color and size combinations.",
      );
    }

    variantDrafts[key] = {
      id: variant._id,
      sku: variant.sku,
      price: String(variant.price),
      costPrice: variant.costPrice == null ? "" : String(variant.costPrice),
      compareAtPrice:
        variant.compareAtPrice == null ? "" : String(variant.compareAtPrice),
      weightGrams:
        variant.weightGrams == null ? "" : String(variant.weightGrams),
      stock: String(variant.stock),
      enabled: variant.isActive,
    };
  }

  const images: ProductImage[] = product.images.map((image) => ({
    url: image.url,
    alt: image.alt,
    color: image.color ?? "",
    ...(image.publicId ? { publicId: image.publicId } : {}),
    ...(image.width !== undefined ? { width: image.width } : {}),
    ...(image.height !== undefined ? { height: image.height } : {}),
  }));

  const details = product.details ?? {};
  const seo = product.seo ?? {};

  return {
    name: product.name,
    slug: product.slug,
    description: product.description,
    category: product.category._id,
    audience: product.audience,
    status: product.status,
    images,
    colors,
    sizes,
    variantDrafts,
    highlights: [...(product.highlights ?? [])],
    details: {
      material: details.material ?? "",
      fit: details.fit ?? "",
      careInstructions: [...(details.careInstructions ?? [])],
      activity: (details.activity ?? []).flatMap((activity) => {
        const label =
          PRODUCT_ACTIVITY_SLUG_TO_LABEL[
            activity as keyof typeof PRODUCT_ACTIVITY_SLUG_TO_LABEL
          ];

        return label ? [label] : [];
      }),
    },
    seo: {
      title: seo.title ?? "",
      description: seo.description ?? "",
    },
    isFeatured: product.isFeatured ?? false,
    featuredOrder: String(product.featuredOrder ?? 0),
  };
}
