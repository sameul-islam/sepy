import AppError from "./AppError.js";

type ProductGalleryImage = {
  color?: string | null;
};

type ProductGalleryVariant = {
  color?: string | null;
  isActive?: boolean;
};

const normalizeColor = (color?: string | null): string | undefined => {
  const normalized = color?.trim().toLowerCase();

  return normalized || undefined;
};

export const assertValidProductColorGallery = (
  images: readonly ProductGalleryImage[],
  variants: readonly ProductGalleryVariant[],
): void => {
  const imageColors = new Set(
    images
      .map((image) => normalizeColor(image.color))
      .filter((color): color is string => Boolean(color)),
  );

  const activeVariantColors = new Set(
    variants
      .filter((variant) => variant.isActive !== false)
      .map((variant) => normalizeColor(variant.color))
      .filter((color): color is string => Boolean(color)),
  );

  const missingImageColors = [...activeVariantColors].filter(
    (color) => !imageColors.has(color),
  );

  const unmatchedImageColors = [...imageColors].filter(
    (color) => !activeVariantColors.has(color),
  );

  if (missingImageColors.length > 0 || unmatchedImageColors.length > 0) {
    const errors: string[] = [];

    if (missingImageColors.length > 0) {
      errors.push(
        `Missing gallery images for variant colors: ${missingImageColors.join(", ")}`,
      );
    }

    if (unmatchedImageColors.length > 0) {
      errors.push(
        `Gallery images have no active variants for colors: ${unmatchedImageColors.join(", ")}`,
      );
    }

    throw new AppError(errors.join(". "), 400);
  }
};
