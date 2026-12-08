import type {
  AdminProduct,
  AdminProductVariant,
  ProductDetailsResponse,
} from "@/types/product-edit";

import type { ProductImage, VariantDraft } from "@/types/product-form";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidVariant(value: unknown): value is AdminProductVariant {
  if (!isRecord(value)) return false;

  return (
    typeof value._id === "string" &&
    /^[a-f\d]{24}$/i.test(value._id) &&
    typeof value.sku === "string" &&
    (value.size === undefined || typeof value.size === "string") &&
    (value.color === undefined || typeof value.color === "string") &&
    typeof value.price === "number" &&
    Number.isFinite(value.price) &&
    (value.compareAtPrice === undefined ||
      value.compareAtPrice === null ||
      (typeof value.compareAtPrice === "number" &&
        Number.isFinite(value.compareAtPrice))) &&
    typeof value.stock === "number" &&
    Number.isSafeInteger(value.stock) &&
    value.stock >= 0 &&
    typeof value.isActive === "boolean"
  );
}

function isValidProduct(value: unknown): value is AdminProduct {
  if (!isRecord(value)) return false;

  const category = value.category;
  const details = value.details;
  const seo = value.seo;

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
        typeof image.alt === "string" &&
        (image.color === undefined || typeof image.color === "string") &&
        (image.publicId === undefined || typeof image.publicId === "string") &&
        (image.width === undefined ||
          (typeof image.width === "number" &&
            Number.isSafeInteger(image.width))) &&
        (image.height === undefined ||
          (typeof image.height === "number" &&
            Number.isSafeInteger(image.height))),
    ) ||
    typeof value.isFeatured !== "boolean" ||
    typeof value.featuredOrder !== "number" ||
    !Number.isSafeInteger(value.featuredOrder) ||
    !Array.isArray(value.highlights) ||
    !value.highlights.every((item) => typeof item === "string") ||
    !isRecord(details) ||
    !isRecord(seo) ||
    !Array.isArray(details.careInstructions) ||
    !Array.isArray(details.activity) ||
    typeof details.material !== "string" ||
    typeof details.fit !== "string" ||
    typeof seo.title !== "string" ||
    typeof seo.description !== "string" ||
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

export function mapProductToEditableForm(product: AdminProduct) {
  const colors = [
    ...new Set(
      product.variants.map((variant) => variant.color ?? "").filter(Boolean),
    ),
  ];

  const sizes = [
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
      compareAtPrice:
        variant.compareAtPrice == null ? "" : String(variant.compareAtPrice),
      stock: String(variant.stock),
      enabled: variant.isActive,
    };
  }

  const images: ProductImage[] = product.images.map((image) => ({
    url: image.url,
    alt: image.alt,
    color: image.color ?? "",
    ...(image.publicId ? { publicId: image.publicId } : {}),
    ...(image.width ? { width: image.width } : {}),
    ...(image.height ? { height: image.height } : {}),
  }));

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
    highlights: [...product.highlights],
    details: {
      material: product.details.material,
      fit: product.details.fit,
      careInstructions: [...product.details.careInstructions],
      activity: [...product.details.activity],
    },
    seo: {
      title: product.seo.title,
      description: product.seo.description,
    },
    isFeatured: product.isFeatured,
    featuredOrder: String(product.featuredOrder),
  };
}
