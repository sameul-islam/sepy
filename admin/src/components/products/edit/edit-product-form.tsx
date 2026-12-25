"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type {
  Category,
  ImageUploadState,
  ProductDetailsDraft,
  ProductEditDraft,
  ProductImage,
  ProductSeoDraft,
  VariantDraft,
} from "@/types/product-form";

import type { AdminProduct } from "@/types/product-edit";

import {
  MAX_PRODUCT_IMAGES,
  MAX_PRODUCT_VARIANTS,
  MAX_POSSIBLE_VARIANT_COMBINATIONS,
  VARIANT_PAGE_SIZE,
  PRODUCT_ACTIVITY_LABEL_TO_SLUG,
  PRODUCT_EDIT_DRAFT_STORAGE_PREFIX,
} from "@/constants/product-form";

import {
  buildVariantCombinations,
  ensureVariantDrafts,
  generateSlug,
  isProductEditDraft,
} from "@/lib/product-form-utils";

import { uploadProductImage } from "@/lib/cloudinary-upload";
import { mapProductToEditableForm } from "@/lib/product-edit-utils";

import BasicInformationSection from "@/components/products/create/basic-information-section";
import VariantsOptionsSection from "@/components/products/create/variants-options-section";
import ProductImagesSection from "@/components/products/create/product-images-section";
import ProductMerchandisingSection from "@/components/products/create/product-merchandising-section";
import VariantMatrixSection from "@/components/products/create/variant-matrix-section";

import {
  cleanupUnusedCloudinaryImages,
  getCloudinaryPublicIdFromUrl,
} from "@/lib/cloudinary-asset";

interface EditProductFormProps {
  product: AdminProduct;
  categories: Category[];
  onRegisterCancelHandler: (handler: () => Promise<boolean>) => void;
  onCancel: () => void;
  isCancelling: boolean;
}

interface ApiResponse {
  success?: boolean;
  message?: string;
  data?: {
    _id?: string;
  };
}

function getApiErrorMessage(result: unknown, fallback: string): string {
  if (
    typeof result === "object" &&
    result !== null &&
    "message" in result &&
    typeof result.message === "string"
  ) {
    return result.message;
  }

  return fallback;
}

function getProductBaselineFingerprint(product: AdminProduct): string {
  const form = mapProductToEditableForm(product);

  const sortedVariantDrafts = Object.fromEntries(
    Object.entries(form.variantDrafts).sort(([a], [b]) => a.localeCompare(b)),
  );

  return JSON.stringify({
    ...form,
    variantDrafts: sortedVariantDrafts,
  });
}

async function requestJson(
  url: string,
  method: "PATCH" | "POST",
  payload: Record<string, unknown>,
): Promise<ApiResponse> {
  const response = await fetch(url, {
    method,
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
    cache: "no-store",
  });

  let result: unknown;

  try {
    result = await response.json();
  } catch {
    throw new Error("The server returned an invalid response.");
  }

  if (response.status === 401) {
    window.location.replace(
      `/session/refresh?returnTo=${encodeURIComponent(
        window.location.pathname,
      )}`,
    );

    throw new Error("Your session has expired. Please log in again.");
  }

  if (
    !response.ok ||
    typeof result !== "object" ||
    result === null ||
    !("success" in result) ||
    result.success !== true
  ) {
    throw new Error(
      getApiErrorMessage(result, "Unable to save product changes."),
    );
  }

  return result as ApiResponse;
}

export default function EditProductForm({
  product,
  categories,
  onRegisterCancelHandler,
  onCancel,
  isCancelling,
}: EditProductFormProps) {
  const [initialForm] = useState(() => mapProductToEditableForm(product));

  const [isDraftLoaded, setIsDraftLoaded] = useState(false);
  const [draftIssue, setDraftIssue] = useState("");
  const [draftStatus, setDraftStatus] = useState("");

  const editDraftStorageKey = `${PRODUCT_EDIT_DRAFT_STORAGE_PREFIX}_${product._id}`;

  const productBaselineFingerprint = getProductBaselineFingerprint(product);

  // Basic information
  const [name, setName] = useState(initialForm.name);
  const [slug, setSlug] = useState(initialForm.slug);
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(true);
  const [description, setDescription] = useState(initialForm.description);
  const [category, setCategory] = useState(initialForm.category);
  const [audience, setAudience] = useState(initialForm.audience);
  const [status, setStatus] = useState(initialForm.status);

  // Product images
  const [images, setImages] = useState<ProductImage[]>(initialForm.images);

  const [imageUploadStates, setImageUploadStates] = useState<
    Record<number, ImageUploadState>
  >({});

  const [isImageUploading, setIsImageUploading] = useState(false);

  const imageUploadController = useRef<AbortController | null>(null);
  const uploadedImagePublicIds = useRef<Set<string>>(new Set());

  // Variant options
  const [colors, setColors] = useState(initialForm.colors);
  const [newColor, setNewColor] = useState("");
  const [colorError, setColorError] = useState("");

  const [sizes, setSizes] = useState(initialForm.sizes);
  const [newSize, setNewSize] = useState("");
  const [sizeError, setSizeError] = useState("");

  const [variantDrafts, setVariantDrafts] = useState<
    Record<string, VariantDraft>
  >(() =>
    ensureVariantDrafts(
      buildVariantCombinations(initialForm.colors, initialForm.sizes),
      initialForm.variantDrafts,
      initialForm.slug,
      false,
    ),
  );

  const [currentVariantPage, setCurrentVariantPage] = useState(1);

  // Merchandising and SEO
  const [highlights, setHighlights] = useState<string[]>(
    initialForm.highlights,
  );

  const [details, setDetails] = useState<ProductDetailsDraft>(
    initialForm.details,
  );

  const [seo, setSeo] = useState<ProductSeoDraft>(initialForm.seo);

  const [isFeatured, setIsFeatured] = useState(initialForm.isFeatured);
  const [featuredOrder, setFeaturedOrder] = useState(initialForm.featuredOrder);

  // Submission
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionError, setSubmissionError] = useState("");
  const [submissionSuccess, setSubmissionSuccess] = useState("");

  const submissionLock = useRef(false);

  const draftSaveTimeoutRef = useRef<number | null>(null);
  const isLeavingRef = useRef(false);
  const isDraftClearedRef = useRef(false);

  const [cleanupError, setCleanupError] = useState("");
  const [isCleaningUploadedImages, setIsCleaningUploadedImages] =
    useState(false);

  useEffect(() => {
    try {
      const savedDraft = localStorage.getItem(editDraftStorageKey);

      if (!savedDraft) {
        setDraftStatus("No previous unsaved changes.");
        return;
      }

      const parsed: unknown = JSON.parse(savedDraft);

      if (!isProductEditDraft(parsed)) {
        setDraftIssue(
          "An invalid local draft was found. Discard it before continuing.",
        );
        return;
      }

      if (parsed.productId !== product._id) {
        setDraftIssue(
          "This local draft belongs to a different product. Discard it before continuing.",
        );
        return;
      }

      if (parsed.baseFingerprint !== productBaselineFingerprint) {
        setDraftIssue(
          "The product has changed on the server since this draft was created. Reload and review the latest product data before continuing.",
        );
        return;
      }

      const restoredImages = parsed.images;
      const originalPublicIds = new Set(
        initialForm.images
          .map(
            (image) =>
              image.publicId ||
              getCloudinaryPublicIdFromUrl(image.url, "product"),
          )
          .filter((id): id is string => Boolean(id)),
      );

      // Track images uploaded in the recovered draft so cancellation
      // can clean up only images that were not in the original product.
      for (const image of restoredImages) {
        const publicId =
          image.publicId || getCloudinaryPublicIdFromUrl(image.url, "product");

        if (publicId && !originalPublicIds.has(publicId)) {
          uploadedImagePublicIds.current.add(publicId);
        }
      }

      setName(parsed.name);
      setSlug(parsed.slug);
      setSlugManuallyEdited(parsed.slugManuallyEdited);
      setDescription(parsed.description);
      setCategory(parsed.category);
      setAudience(parsed.audience);
      setStatus(parsed.status);

      setImages(restoredImages);
      setColors(parsed.colors);
      setNewColor(parsed.newColor);
      setSizes(parsed.sizes);
      setNewSize(parsed.newSize);
      setVariantDrafts(parsed.variantDrafts);

      setHighlights(parsed.highlights ?? []);

      setDetails(
        parsed.details ?? {
          material: "",
          fit: "",
          careInstructions: [],
          activity: [],
        },
      );

      setSeo(
        parsed.seo ?? {
          title: "",
          description: "",
        },
      );

      setIsFeatured(parsed.isFeatured ?? false);
      setFeaturedOrder(parsed.featuredOrder ?? "0");

      setDraftStatus("Recovered unsaved changes from this device.");
    } catch (error) {
      console.error("Unable to restore product edit draft:", error);

      setDraftIssue(
        "The saved local draft could not be read. Discard it before continuing.",
      );
    } finally {
      setIsDraftLoaded(true);
    }
  }, [
    editDraftStorageKey,
    product._id,
    productBaselineFingerprint,
    initialForm.images,
  ]);

  useEffect(() => {
    if (
      !isDraftLoaded ||
      draftIssue ||
      isImageUploading ||
      isSubmitting ||
      isLeavingRef.current ||
      isDraftClearedRef.current
    ) {
      return;
    }

    const draft: ProductEditDraft & {
      productId: string;
      baseFingerprint: string;
    } = {
      version: 1,

      productId: product._id,
      baseFingerprint: productBaselineFingerprint,

      name,
      slug,
      slugManuallyEdited,
      description,
      category,
      audience,
      status,

      images,
      colors,
      newColor,

      sizes,
      newSize,

      variantDrafts,

      highlights,
      details,
      seo,
      isFeatured,
      featuredOrder,
    };

    const timeoutId = window.setTimeout(() => {
      draftSaveTimeoutRef.current = null;

      if (
        isLeavingRef.current ||
        isDraftClearedRef.current ||
        submissionLock.current
      ) {
        return;
      }

      try {
        setDraftStatus("Saving draft...");

        localStorage.setItem(editDraftStorageKey, JSON.stringify(draft));

        setDraftStatus("Draft saved on this device.");
      } catch (error) {
        console.error("Unable to save product edit draft:", error);
        setDraftStatus("Unable to save the local draft.");
      }
    }, 700);

    draftSaveTimeoutRef.current = timeoutId;

    return () => {
      window.clearTimeout(timeoutId);

      if (draftSaveTimeoutRef.current === timeoutId) {
        draftSaveTimeoutRef.current = null;
      }
    };
  }, [
    isDraftLoaded,
    draftIssue,
    isImageUploading,
    isSubmitting,
    editDraftStorageKey,
    product._id,
    productBaselineFingerprint,
    name,
    slug,
    slugManuallyEdited,
    description,
    category,
    audience,
    status,
    images,
    colors,
    newColor,
    sizes,
    newSize,
    variantDrafts,
    highlights,
    details,
    seo,
    isFeatured,
    featuredOrder,
  ]);

  // Variant calculations
  const combinations = useMemo(
    () => buildVariantCombinations(colors, sizes),
    [colors, sizes],
  );

  const totalVariantPages = Math.max(
    1,
    Math.ceil(combinations.length / VARIANT_PAGE_SIZE),
  );

  const safeVariantPage = Math.min(currentVariantPage, totalVariantPages);

  const paginatedCombinations = useMemo(() => {
    const startIndex = (safeVariantPage - 1) * VARIANT_PAGE_SIZE;

    return combinations.slice(startIndex, startIndex + VARIANT_PAGE_SIZE);
  }, [combinations, safeVariantPage]);

  const enabledCombinations = combinations.filter(
    (combination) => variantDrafts[combination.key]?.enabled,
  );

  const selectedVariantCount = enabledCombinations.length;

  const skuCounts = new Map<string, number>();

  for (const variant of Object.values(variantDrafts)) {
    const sku = variant.sku.trim().toUpperCase();

    if (sku) {
      skuCounts.set(sku, (skuCounts.get(sku) ?? 0) + 1);
    }
  }

  function getVariantError(key: string): string {
    const variant = variantDrafts[key];

    if (!variant) {
      return "Variant is initializing.";
    }

    const sku = variant.sku.trim().toUpperCase();

    if (!sku) return "SKU is required.";
    if (sku.length > 64) return "SKU cannot exceed 64 characters.";

    if ((skuCounts.get(sku) ?? 0) > 1) {
      return "Duplicate SKU detected.";
    }

    const price = Number(variant.price);

    if (!variant.price.trim() || !Number.isFinite(price) || price <= 0) {
      return "Enter a valid selling price greater than zero.";
    }

    const costPrice = Number(variant.costPrice);

    if (
      !variant.costPrice.trim() ||
      !/^\d+(?:\.\d{1,2})?$/.test(variant.costPrice.trim()) ||
      !Number.isFinite(costPrice) ||
      costPrice < 0 ||
      !Number.isSafeInteger(Math.round(costPrice * 100))
    ) {
      return "Enter a valid cost price (zero or greater, up to two decimal places).";
    }

    if (variant.compareAtPrice.trim()) {
      const compareAtPrice = Number(variant.compareAtPrice);

      if (!Number.isFinite(compareAtPrice) || compareAtPrice <= price) {
        return "Compare-at price must be greater than selling price.";
      }
    }

    const weightGrams = variant.weightGrams ?? "";

    if (
      !variant.id &&
      (!/^[1-9]\d*$/.test(weightGrams) ||
        !Number.isSafeInteger(Number(weightGrams)))
    ) {
      return "Enter a valid product weight in whole grams.";
    }

    if (
      !/^\d+$/.test(variant.stock) ||
      !Number.isSafeInteger(Number(variant.stock))
    ) {
      return "Stock must be a non-negative whole number.";
    }

    return "";
  }

  const invalidVariantCount = enabledCombinations.filter(
    (combination) => getVariantError(combination.key) !== "",
  ).length;

  // Basic information handlers
  function handleNameChange(value: string) {
    setName(value);

    if (!slugManuallyEdited) {
      setSlug(generateSlug(value));
    }
  }

  function handleSlugChange(value: string) {
    setSlugManuallyEdited(true);
    setSlug(generateSlug(value));
  }

  async function cleanupNewProductImageIfUnused(
    image: ProductImage,
    remainingImages: ProductImage[],
  ) {
    const publicId =
      image.publicId || getCloudinaryPublicIdFromUrl(image.url, "product");

    if (!publicId || !uploadedImagePublicIds.current.has(publicId)) {
      return;
    }

    const isStillUsed = remainingImages.some((item) => {
      const itemPublicId =
        item.publicId || getCloudinaryPublicIdFromUrl(item.url, "product");

      return itemPublicId === publicId;
    });

    if (isStillUsed) return;

    let cleanup;

    try {
      cleanup = await cleanupUnusedCloudinaryImages("product", [publicId]);
    } catch (error) {
      console.warn("Unable to clean up unused product image:", error);
      return;
    }

    if (cleanup.failed.length > 0) {
      console.warn("Unable to clean up unused product image:", cleanup.failed);
      return;
    }

    uploadedImagePublicIds.current.delete(publicId);
  }

  const cleanupUploadedImagesBeforeCancel = useCallback(async () => {
    if (submissionLock.current || imageUploadController.current) {
      setCleanupError(
        "Please wait until the current save or image upload operation is complete.",
      );
      return false;
    }

    // Immediately prevent any pending or future autosave.
    isLeavingRef.current = true;

    if (draftSaveTimeoutRef.current !== null) {
      window.clearTimeout(draftSaveTimeoutRef.current);
      draftSaveTimeoutRef.current = null;
    }

    setIsCleaningUploadedImages(true);
    setCleanupError("");

    try {
      const publicIds = [...uploadedImagePublicIds.current];

      // Clean uploaded images only when there are images to clean.
      if (publicIds.length > 0) {
        const cleanup = await cleanupUnusedCloudinaryImages(
          "product",
          publicIds,
        );

        const failedPublicIds = new Set(
          cleanup.failed.map((item) => item.publicId),
        );

        for (const publicId of publicIds) {
          if (!failedPublicIds.has(publicId)) {
            uploadedImagePublicIds.current.delete(publicId);
          }
        }

        if (cleanup.failed.length > 0) {
          console.warn(
            "Product edit cancellation cleanup failures:",
            cleanup.failed,
          );

          setCleanupError(
            `${cleanup.failed.length} uploaded image(s) could not be cleaned up. Please retry before leaving this page.`,
          );

          isLeavingRef.current = false;
          return false;
        }
      }

      // Always clear the local draft, even if no image was uploaded.
      localStorage.removeItem(editDraftStorageKey);

      if (localStorage.getItem(editDraftStorageKey) !== null) {
        throw new Error("The local product draft could not be removed.");
      }

      isDraftClearedRef.current = true;
      setDraftStatus("");

      return true;
    } catch (error) {
      console.error("Unable to complete product edit cancellation:", error);

      setCleanupError(
        error instanceof Error
          ? error.message
          : "Unable to clean up the local product draft. Please try again.",
      );

      isLeavingRef.current = false;
      return false;
    } finally {
      setIsCleaningUploadedImages(false);
    }
  }, [editDraftStorageKey]);

  useEffect(() => {
    onRegisterCancelHandler(cleanupUploadedImagesBeforeCancel);
  }, [onRegisterCancelHandler, cleanupUploadedImagesBeforeCancel]);

  // Image handlers
  async function handleImageUpload(index: number, file?: File) {
    if (!file || imageUploadController.current) return;

    const controller = new AbortController();

    imageUploadController.current = controller;
    setIsImageUploading(true);

    setImageUploadStates((current) => ({
      ...current,
      [index]: {
        status: "uploading",
        progress: 0,
        error: "",
      },
    }));

    const previousImage = images[index];

    try {
      const uploadedImage = await uploadProductImage(file, {
        signal: controller.signal,
        onProgress: (progress) => {
          setImageUploadStates((current) => ({
            ...current,
            [index]: {
              status: "uploading",
              progress,
              error: "",
            },
          }));
        },
      });

      uploadedImagePublicIds.current.add(uploadedImage.publicId);

      if (previousImage) {
        void cleanupNewProductImageIfUnused(
          previousImage,
          images.filter((_, imageIndex) => imageIndex !== index),
        );
      }

      setImages((current) =>
        current.map((image, imageIndex) =>
          imageIndex === index
            ? {
                ...image,
                url: uploadedImage.url,
                publicId: uploadedImage.publicId,
                width: uploadedImage.width,
                height: uploadedImage.height,
              }
            : image,
        ),
      );

      setImageUploadStates((current) => ({
        ...current,
        [index]: {
          status: "uploaded",
          progress: 100,
          error: "",
        },
      }));
    } catch (error) {
      const isAborted = error instanceof Error && error.name === "AbortError";

      setImageUploadStates((current) => ({
        ...current,
        [index]: {
          status: isAborted ? "idle" : "error",
          progress: 0,
          error: isAborted
            ? ""
            : error instanceof Error
              ? error.message
              : "Image upload failed. Please try again.",
        },
      }));
    } finally {
      if (imageUploadController.current === controller) {
        imageUploadController.current = null;
      }

      setIsImageUploading(false);
    }
  }

  function updateImage(
    index: number,
    field: keyof ProductImage,
    value: string,
  ) {
    const previousImage = images[index];

    const nextImages = images.map((image, imageIndex) => {
      if (imageIndex !== index) return image;

      if (field === "url") {
        return {
          url: value,
          alt: image.alt,
          color: image.color,
        };
      }

      return {
        ...image,
        [field]: value,
      };
    });

    setImages(nextImages);

    if (field === "url" && previousImage) {
      void cleanupNewProductImageIfUnused(previousImage, nextImages);

      setImageUploadStates((current) => ({
        ...current,
        [index]: {
          status: "idle",
          progress: 0,
          error: "",
        },
      }));
    }
  }

  function addImage(color = "") {
    if (isImageUploading) return;

    setImages((current) =>
      current.length >= MAX_PRODUCT_IMAGES
        ? current
        : [
            ...current,
            {
              url: "",
              alt: "",
              color,
            },
          ],
    );
  }

  function removeImage(index: number) {
    if (isImageUploading) return;

    const removedImage = images[index];
    const nextImages = images.filter((_, imageIndex) => imageIndex !== index);

    setImages(nextImages);

    if (removedImage) {
      void cleanupNewProductImageIfUnused(removedImage, nextImages);
    }

    setImageUploadStates((current) =>
      Object.fromEntries(
        Object.entries(current).flatMap(([key, state]) => {
          const imageIndex = Number(key);

          if (imageIndex === index) return [];

          return [[imageIndex > index ? imageIndex - 1 : imageIndex, state]];
        }),
      ),
    );
  }

  // Variant option handlers
  function syncVariantDrafts(nextColors: string[], nextSizes: string[]) {
    const nextCombinations = buildVariantCombinations(nextColors, nextSizes);

    // Existing drafts and their database IDs are preserved.
    setVariantDrafts((current) =>
      ensureVariantDrafts(nextCombinations, current, slug),
    );
  }

  function addColor() {
    const normalizedColor = newColor.trim().toLowerCase();

    if (!normalizedColor) {
      setColorError("Please enter a color name.");
      return;
    }

    if (normalizedColor.length > 60) {
      setColorError("Color name cannot exceed 60 characters.");
      return;
    }

    if (colors.includes(normalizedColor)) {
      setColorError("This color has already been added.");
      return;
    }

    const nextColors = [...colors, normalizedColor];

    const nextCombinationCount =
      Math.max(1, nextColors.length) * Math.max(1, sizes.length);

    if (nextCombinationCount > MAX_POSSIBLE_VARIANT_COMBINATIONS) {
      setColorError(
        `Adding this color would exceed the maximum of ${MAX_POSSIBLE_VARIANT_COMBINATIONS} possible combinations.`,
      );
      return;
    }

    syncVariantDrafts(nextColors, sizes);

    setColors(nextColors);
    setCurrentVariantPage(1);
    setNewColor("");
    setColorError("");
  }

  function removeColor(colorToRemove: string) {
    const nextColors = colors.filter((color) => color !== colorToRemove);

    syncVariantDrafts(nextColors, sizes);

    setColors(nextColors);
    setCurrentVariantPage(1);

    // Images assigned to a removed color become shared images.
    setImages((current) =>
      current.map((image) =>
        image.color === colorToRemove ? { ...image, color: "" } : image,
      ),
    );
  }

  function addSize() {
    const normalizedSize = newSize.trim().toUpperCase();

    if (!normalizedSize) {
      setSizeError("Please enter a size.");
      return;
    }

    if (normalizedSize.length > 40) {
      setSizeError("Size cannot exceed 40 characters.");
      return;
    }

    if (sizes.includes(normalizedSize)) {
      setSizeError("This size has already been added.");
      return;
    }

    const nextSizes = [...sizes, normalizedSize];

    const nextCombinationCount =
      Math.max(1, colors.length) * Math.max(1, nextSizes.length);

    if (nextCombinationCount > MAX_POSSIBLE_VARIANT_COMBINATIONS) {
      setSizeError(
        `Adding this size would exceed the maximum of ${MAX_POSSIBLE_VARIANT_COMBINATIONS} possible combinations.`,
      );
      return;
    }

    syncVariantDrafts(colors, nextSizes);

    setSizes(nextSizes);
    setCurrentVariantPage(1);
    setNewSize("");
    setSizeError("");
  }

  function removeSize(sizeToRemove: string) {
    const nextSizes = sizes.filter((size) => size !== sizeToRemove);

    syncVariantDrafts(colors, nextSizes);

    setSizes(nextSizes);
    setCurrentVariantPage(1);
  }

  function updateVariant(
    key: string,
    field: keyof VariantDraft,
    value: string | boolean,
  ) {
    setVariantDrafts((current) => {
      const existingVariant = current[key];

      if (!existingVariant) return current;

      if (field === "enabled" && value === true && !existingVariant.enabled) {
        const enabledCount = combinations.reduce(
          (count, combination) =>
            count + (current[combination.key]?.enabled ? 1 : 0),
          0,
        );

        if (enabledCount >= MAX_PRODUCT_VARIANTS) {
          return current;
        }
      }

      return {
        ...current,
        [key]: {
          ...existingVariant,
          [field]: value,
        },
      };
    });
  }

  // Product and variant payload helpers
  function getProductPayload(): Record<string, unknown> {
    const parsedFeaturedOrder = Number(featuredOrder);

    return {
      name: name.trim(),
      slug: slug.trim(),
      description: description.trim(),
      category,
      audience,
      images: images.map((image) => ({
        url: image.url.trim(),
        alt: image.alt.trim(),
        ...(image.color ? { color: image.color } : {}),
        ...(image.publicId ? { publicId: image.publicId } : {}),
        ...(image.width !== undefined ? { width: image.width } : {}),
        ...(image.height !== undefined ? { height: image.height } : {}),
      })),
      options: {
        colors,
        sizes,
      },
      isFeatured,
      featuredOrder: parsedFeaturedOrder,
      highlights: highlights.map((item) => item.trim()),

      details: {
        material: details.material.trim() || null,
        fit: details.fit.trim() || null,
        careInstructions: details.careInstructions
          .map((item) => item.trim())
          .filter(Boolean),
        activity: details.activity.map(
          (activity) => PRODUCT_ACTIVITY_LABEL_TO_SLUG[activity],
        ),
      },
      seo: {
        title: seo.title.trim() || null,
        description: seo.description.trim() || null,
      },
    };
  }

  function getVariantPayload(
    combinationKey: string,
    variant: VariantDraft,
  ): Record<string, unknown> {
    const [color, size] = JSON.parse(combinationKey) as [string, string];

    const price = Number(variant.price);
    const costPrice = Number(variant.costPrice);
    const compareAtPrice = variant.compareAtPrice.trim()
      ? Number(variant.compareAtPrice)
      : undefined;

    return {
      sku: variant.sku.trim().toUpperCase(),
      ...(color ? { color } : {}),
      ...(size ? { size } : {}),
      price,
      costPrice,
      ...(compareAtPrice !== undefined ? { compareAtPrice } : {}),
      ...((variant.weightGrams ?? "").trim()
        ? { weightGrams: Number(variant.weightGrams) }
        : {}),
      stock: Number(variant.stock),
    };
  }

  function validateForm(): string {
    if (!name.trim()) return "Product name is required.";
    if (name.trim().length > 160) {
      return "Product name cannot exceed 160 characters.";
    }

    if (!slug.trim()) return "Product slug is required.";

    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug.trim()) || slug.length > 180) {
      return "Enter a valid product slug.";
    }

    if (!description.trim()) {
      return "Product description is required.";
    }

    if (description.length > 10000) {
      return "Description cannot exceed 10,000 characters.";
    }

    if (!category) return "Please select a product category.";

    if (!["women", "men", "unisex"].includes(audience)) {
      return "Please select a valid audience.";
    }

    if (!["draft", "active", "archived"].includes(status)) {
      return "Please select a valid product status.";
    }

    if (images.length < 1) {
      return "At least one product image is required.";
    }

    if (images.length > MAX_PRODUCT_IMAGES) {
      return `A maximum of ${MAX_PRODUCT_IMAGES} images is allowed.`;
    }

    if (
      images.some(
        (image) =>
          !image.url.trim() ||
          !image.alt.trim() ||
          (image.color && !colors.includes(image.color)),
      )
    ) {
      return "Every product image needs a valid URL, alt text and color assignment.";
    }

    if (isImageUploading) {
      return "Please wait until the image upload is complete.";
    }

    if (selectedVariantCount < 1) {
      return "At least one variant must be enabled.";
    }

    if (selectedVariantCount > MAX_PRODUCT_VARIANTS) {
      return `A maximum of ${MAX_PRODUCT_VARIANTS} variants is allowed.`;
    }

    if (invalidVariantCount > 0) {
      return "Please fix all invalid variants before saving.";
    }

    const newVariantCount = enabledCombinations.filter(
      (combination) => !variantDrafts[combination.key]?.id,
    ).length;

    if (product.variants.length + newVariantCount > MAX_PRODUCT_VARIANTS) {
      return `The product cannot exceed ${MAX_PRODUCT_VARIANTS} total variants, including inactive variants.`;
    }

    if (highlights.length > 8) {
      return "A maximum of 8 product highlights is allowed.";
    }

    if (highlights.some((item) => !item.trim() || item.trim().length > 180)) {
      return "Each product highlight must contain 1–180 characters.";
    }

    if (details.material.length > 160) {
      return "Material cannot exceed 160 characters.";
    }

    if (details.fit.length > 120) {
      return "Fit cannot exceed 120 characters.";
    }

    if (details.careInstructions.length > 12) {
      return "A maximum of 12 care instructions is allowed.";
    }

    if (
      details.careInstructions.some(
        (item) => !item.trim() || item.trim().length > 240,
      )
    ) {
      return "Each care instruction must contain 1–240 characters.";
    }

    if (seo.title.length > 70) {
      return "SEO title cannot exceed 70 characters.";
    }

    if (seo.description.length > 170) {
      return "SEO description cannot exceed 170 characters.";
    }

    const order = Number(featuredOrder);

    if (
      !/^\d+$/.test(featuredOrder) ||
      !Number.isSafeInteger(order) ||
      order < 0
    ) {
      return "Featured order must be a non-negative whole number.";
    }

    return "";
  }

  function hasStructuralChanges(): boolean {
    const imagesChanged =
      JSON.stringify(images) !== JSON.stringify(initialForm.images);

    const categoryChanged = category !== initialForm.category;

    const colorsChanged =
      JSON.stringify(colors) !== JSON.stringify(initialForm.colors);

    const sizesChanged =
      JSON.stringify(sizes) !== JSON.stringify(initialForm.sizes);

    // Detect every persisted variant activation-state transition.
    const variantStructureChanged = product.variants.some((variant) => {
      const key = JSON.stringify([variant.color ?? "", variant.size ?? ""]);

      const draft = variantDrafts[key];

      const existsInCurrentCombinations = combinations.some(
        (combination) => combination.key === key,
      );

      const shouldBeActive = Boolean(
        draft?.enabled && existsInCurrentCombinations,
      );

      return variant.isActive !== shouldBeActive;
    });

    const newEnabledVariant = enabledCombinations.some(
      (combination) => !variantDrafts[combination.key]?.id,
    );

    return (
      imagesChanged ||
      categoryChanged ||
      colorsChanged ||
      sizesChanged ||
      variantStructureChanged ||
      newEnabledVariant
    );
  }

  // Save workflow

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submissionLock.current || isSubmitting) return;

    setSubmissionError("");
    setSubmissionSuccess("");

    const validationError = validateForm();

    if (validationError) {
      setSubmissionError(validationError);
      return;
    }

    submissionLock.current = true;
    setIsSubmitting(true);

    isLeavingRef.current = false;

    if (draftSaveTimeoutRef.current !== null) {
      window.clearTimeout(draftSaveTimeoutRef.current);
      draftSaveTimeoutRef.current = null;
    }

    let temporarilyDrafted = false;
    let keepDraftDuringSync = false;
    let hasStartedMutating = false;

    try {
      const currentIsActive = product.status === "active";
      const structuralChanges = hasStructuralChanges();

      // Temporarily draft an active product before structural changes.
      if (currentIsActive && structuralChanges) {
        await requestJson(`/api/products/${product._id}`, "PATCH", {
          status: "draft",
        });

        hasStartedMutating = true;
        temporarilyDrafted = true;
      }

      // Any product targeting Active must remain Draft until
      // all product and variant changes have been synchronized.
      keepDraftDuringSync =
        temporarilyDrafted || (status === "active" && !currentIsActive);

      const productPayload = getProductPayload();

      await requestJson(`/api/products/${product._id}`, "PATCH", {
        ...productPayload,
        status: keepDraftDuringSync ? "draft" : status,
      });

      hasStartedMutating = true;

      const currentCombinationKeys = new Set(
        combinations.map((combination) => combination.key),
      );

      // First deactivate persisted variants that were removed or disabled.
      for (const [key, variant] of Object.entries(variantDrafts)) {
        if (!variant.id) continue;

        const shouldRemainActive =
          currentCombinationKeys.has(key) && variant.enabled;

        const originalVariant = product.variants.find(
          (item) => item._id === variant.id,
        );

        if (!originalVariant) continue;

        if (!shouldRemainActive && originalVariant.isActive) {
          await requestJson(`/api/variants/${variant.id}`, "PATCH", {
            isActive: false,
          });

          hasStartedMutating = true;
        }
      }

      // Then update existing variants and create new enabled variants.
      for (const combination of combinations) {
        const variant = variantDrafts[combination.key];

        if (!variant || !variant.enabled) continue;

        const variantPayload = getVariantPayload(combination.key, variant);

        if (variant.id) {
          const originalVariant = product.variants.find(
            (item) => item._id === variant.id,
          );

          const changed =
            !originalVariant ||
            originalVariant.sku !== variantPayload.sku ||
            originalVariant.price !== variantPayload.price ||
            originalVariant.costPrice !== variantPayload.costPrice ||
            (originalVariant.compareAtPrice ?? null) !==
              (variantPayload.compareAtPrice ?? null) ||
            originalVariant.stock !== variantPayload.stock ||
            (originalVariant.weightGrams ?? null) !==
              (variantPayload.weightGrams ?? null) ||
            !originalVariant.isActive;

          if (changed) {
            await requestJson(`/api/variants/${variant.id}`, "PATCH", {
              ...variantPayload,
              compareAtPrice: variantPayload.compareAtPrice ?? null,
              isActive: true,
            });

            hasStartedMutating = true;
          }
        } else {
          await requestJson("/api/variants", "POST", {
            product: product._id,
            ...variantPayload,
          });

          hasStartedMutating = true;
        }
      }

      // Restore/apply the target status only after variant synchronization.
      if (keepDraftDuringSync) {
        await requestJson(`/api/products/${product._id}`, "PATCH", {
          status,
        });

        hasStartedMutating = true;
      }

      // Collect all images currently retained by the saved product.
      const retainedPublicIds = new Set(
        images
          .map(
            (image) =>
              image.publicId ||
              getCloudinaryPublicIdFromUrl(image.url, "product"),
          )
          .filter((publicId): publicId is string => Boolean(publicId)),
      );

      // Collect previously saved images that are no longer retained.
      const removedOriginalPublicIds = initialForm.images
        .map(
          (image) =>
            image.publicId ||
            getCloudinaryPublicIdFromUrl(image.url, "product"),
        )
        .filter((publicId): publicId is string => Boolean(publicId))
        .filter((publicId) => !retainedPublicIds.has(publicId));

      // Include newly uploaded images that were replaced or removed.
      const removedNewPublicIds = [...uploadedImagePublicIds.current].filter(
        (publicId) => !retainedPublicIds.has(publicId),
      );

      const cleanupPublicIds = [
        ...new Set([...removedOriginalPublicIds, ...removedNewPublicIds]),
      ];

      if (cleanupPublicIds.length > 0) {
        const cleanup = await cleanupUnusedCloudinaryImages(
          "product",
          cleanupPublicIds,
        );

        if (cleanup.failed.length > 0) {
          console.warn(
            "Some unused product images could not be cleaned up:",
            cleanup.failed,
          );
        }
      }

      // Stop all future autosaves before clearing the saved draft.
      isDraftClearedRef.current = true;
      isLeavingRef.current = true;

      if (draftSaveTimeoutRef.current !== null) {
        window.clearTimeout(draftSaveTimeoutRef.current);
        draftSaveTimeoutRef.current = null;
      }

      try {
        localStorage.removeItem(editDraftStorageKey);

        if (localStorage.getItem(editDraftStorageKey) !== null) {
          throw new Error("The local product draft could not be removed.");
        }

        setDraftStatus("Product changes saved successfully.");
      } catch (error) {
        console.error("Unable to clear product edit draft:", error);

        setDraftIssue(
          "Product changes were saved, but the previous local draft could not be removed. Please discard the previous draft after the page reloads.",
        );
      }

      setSubmissionSuccess(
        "Product updated successfully. Reloading the latest product data...",
      );

      // Reload to obtain newly created variant IDs and fresh server state.
      window.setTimeout(() => {
        window.location.reload();
      }, 900);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Something went wrong while saving the product.";

      if (hasStartedMutating) {
        const partialUpdateMessage = keepDraftDuringSync
          ? " The product remains in draft status. Some changes may already have been saved. Please reload the page and review its current data before trying again."
          : " Some changes may already have been saved. Please reload the page and review its current data before trying again.";

        setSubmissionError(`${message}${partialUpdateMessage}`);
      } else {
        setSubmissionError(message);
      }
    } finally {
      submissionLock.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {draftIssue ? (
        <div
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3"
        >
          <p className="text-sm leading-6 text-amber-800">{draftIssue}</p>

          <button
            type="button"
            onClick={() => {
              try {
                localStorage.removeItem(editDraftStorageKey);
                setDraftIssue("");
                setDraftStatus("Previous draft discarded.");
              } catch (error) {
                console.error("Unable to discard product draft:", error);
                setDraftStatus("Unable to discard the local draft.");
              }
            }}
            className="mt-2 text-sm font-semibold text-amber-900 underline"
          >
            Discard Previous Draft
          </button>
        </div>
      ) : (
        draftStatus && (
          <p role="status" className="text-xs text-[#85857e]">
            {draftStatus}
          </p>
        )
      )}

      <BasicInformationSection
        name={name}
        slug={slug}
        description={description}
        category={category}
        audience={audience}
        status={status}
        categories={categories}
        loadingCategories={false}
        categoryError=""
        onNameChange={handleNameChange}
        onSlugChange={handleSlugChange}
        onDescriptionChange={setDescription}
        onCategoryChange={setCategory}
        onAudienceChange={setAudience}
        onStatusChange={setStatus}
        onRetryCategories={() => undefined}
      />

      <VariantsOptionsSection
        colors={colors}
        newColor={newColor}
        colorError={colorError}
        sizes={sizes}
        newSize={newSize}
        sizeError={sizeError}
        onNewColorChange={(value) => {
          setNewColor(value);
          setColorError("");
        }}
        onAddColor={addColor}
        onRemoveColor={removeColor}
        onNewSizeChange={(value) => {
          setNewSize(value);
          setSizeError("");
        }}
        onAddSize={addSize}
        onRemoveSize={removeSize}
      />

      <ProductImagesSection
        images={images}
        colors={colors}
        imageUploadStates={imageUploadStates}
        isImageUploading={isImageUploading}
        onUploadImage={(index, file) => {
          void handleImageUpload(index, file);
        }}
        onUpdateImage={updateImage}
        onAddImage={addImage}
        onRemoveImage={removeImage}
        onCancelUpload={() => imageUploadController.current?.abort()}
      />

      <ProductMerchandisingSection
        highlights={highlights}
        setHighlights={setHighlights}
        details={details}
        setDetails={setDetails}
        seo={seo}
        setSeo={setSeo}
        isFeatured={isFeatured}
        setIsFeatured={setIsFeatured}
        featuredOrder={featuredOrder}
        setFeaturedOrder={setFeaturedOrder}
      />

      <VariantMatrixSection
        combinations={combinations}
        paginatedCombinations={paginatedCombinations}
        variantDrafts={variantDrafts}
        safeVariantPage={safeVariantPage}
        totalVariantPages={totalVariantPages}
        selectedVariantCount={selectedVariantCount}
        invalidVariantCount={invalidVariantCount}
        getVariantError={getVariantError}
        onPageChange={(page) =>
          setCurrentVariantPage(Math.max(1, Math.min(totalVariantPages, page)))
        }
        onUpdateVariant={updateVariant}
      />

      {cleanupError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3"
        >
          <p className="text-sm leading-6 text-red-700">{cleanupError}</p>
        </div>
      )}

      {submissionError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3"
        >
          <p className="text-sm leading-6 text-red-700">{submissionError}</p>
        </div>
      )}

      {submissionSuccess && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3"
        >
          <p className="text-sm leading-6 text-emerald-800">
            {submissionSuccess}
          </p>
        </div>
      )}

      <div className="flex flex-col-reverse gap-3 border-t border-[#e5e5e0] pt-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <p className="text-xs leading-5 text-[#85857e]">
            Review all product information and variant details before saving.
          </p>

          {isCleaningUploadedImages && (
            <p className="text-xs text-[#77766f]">
              Cleaning up uploaded images...
            </p>
          )}
        </div>

        <div className="flex flex-col-reverse gap-3 sm:flex-row">
          <button
            type="button"
            onClick={onCancel}
            disabled={
              isSubmitting ||
              isImageUploading ||
              isCancelling ||
              isCleaningUploadedImages
            }
            className="inline-flex h-12 items-center justify-center rounded-xl border border-[#e5e5e0] px-7 text-sm font-semibold text-[#45443e] transition-colors hover:bg-[#f7f7f5] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isCancelling || isCleaningUploadedImages
              ? "Cleaning..."
              : "Cancel"}
          </button>

          <button
            type="submit"
            disabled={isSubmitting || isImageUploading || isCancelling}
            className="inline-flex h-12 items-center justify-center rounded-xl bg-[#171717] px-7 text-sm font-semibold text-white transition-colors hover:bg-[#383833] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSubmitting ? "Saving Changes..." : "Save Product Changes"}
          </button>
        </div>
      </div>
    </form>
  );
}
