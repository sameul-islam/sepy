"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { uploadProductImage } from "@/lib/cloudinary-upload";
import type {
  Category,
  ProductImage,
  ImageUploadState,
  VariantDraft,
  ProductDraft,
  ProductDetailsDraft,
  ProductSeoDraft,
} from "@/types/product-form";

import {
  MAX_PRODUCT_IMAGES,
  MAX_PRODUCT_VARIANTS,
  MAX_POSSIBLE_VARIANT_COMBINATIONS,
  VARIANT_PAGE_SIZE,
  PRODUCT_DRAFT_STORAGE_KEY,
} from "@/constants/product-form";

import {
  isCategoryResponse,
  isProductDraft,
  generateSlug,
  buildVariantCombinations,
  ensureVariantDrafts,
} from "@/lib/product-form-utils";

import BasicInformationSection from "@/components/products/create/basic-information-section";
import VariantsOptionsSection from "@/components/products/create/variants-options-section";
import ProductImagesSection from "@/components/products/create/product-images-section";
import VariantMatrixSection from "@/components/products/create/variant-matrix-section";
import FormActionsSection from "@/components/products/create/form-actions-section";
import ProductMerchandisingSection from "@/components/products/create/product-merchandising-section";
import { MdOutlineKeyboardDoubleArrowLeft } from "react-icons/md";
import {
  cleanupUnusedCloudinaryImages,
  getCloudinaryPublicIdFromUrl,
} from "@/lib/cloudinary-asset";

export default function NewProductPage() {
  const router = useRouter();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionError, setSubmissionError] = useState("");

  const submissionLock = useRef(false);

  const [categories, setCategories] = useState<Category[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [categoryError, setCategoryError] = useState("");

  const [categoryRetryCount, setCategoryRetryCount] = useState(0);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [audience, setAudience] = useState("unisex");
  const [status, setStatus] = useState("draft");

  const [images, setImages] = useState<ProductImage[]>([
    { url: "", alt: "", color: "" },
  ]);

  const [colors, setColors] = useState<string[]>([]);
  const [newColor, setNewColor] = useState("");
  const [colorError, setColorError] = useState("");

  const [sizes, setSizes] = useState<string[]>([]);
  const [newSize, setNewSize] = useState("");
  const [sizeError, setSizeError] = useState("");

  const [variantDrafts, setVariantDrafts] = useState<
    Record<string, VariantDraft>
  >({});

  const [highlights, setHighlights] = useState<string[]>([]);

  const [details, setDetails] = useState<ProductDetailsDraft>({
    material: "",
    fit: "",
    careInstructions: [],
    activity: [],
  });

  const [seo, setSeo] = useState<ProductSeoDraft>({
    title: "",
    description: "",
  });

  const [isFeatured, setIsFeatured] = useState(false);
  const [featuredOrder, setFeaturedOrder] = useState("0");

  const [currentVariantPage, setCurrentVariantPage] = useState(1);

  const [isDraftLoaded, setIsDraftLoaded] = useState(false);

  const [imageUploadStates, setImageUploadStates] = useState<
    Record<number, ImageUploadState>
  >({});

  const [isImageUploading, setIsImageUploading] = useState(false);

  const imageUploadController = useRef<AbortController | null>(null);
  const uploadedImagePublicIds = useRef<Set<string>>(new Set());

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      let restoredColors: string[] = [];
      let restoredSizes: string[] = [];
      let restoredSlug = "";

      let restoredVariantDrafts: Record<string, VariantDraft> = {};

      try {
        const savedDraft = localStorage.getItem(PRODUCT_DRAFT_STORAGE_KEY);

        if (savedDraft) {
          const parsedDraft: unknown = JSON.parse(savedDraft);

          if (!isProductDraft(parsedDraft)) {
            localStorage.removeItem(PRODUCT_DRAFT_STORAGE_KEY);
          } else {
            restoredColors = parsedDraft.colors;
            restoredSizes = parsedDraft.sizes;
            restoredSlug = parsedDraft.slug;
            restoredVariantDrafts = parsedDraft.variantDrafts;

            setName(parsedDraft.name);
            setSlug(parsedDraft.slug);
            setSlugManuallyEdited(parsedDraft.slugManuallyEdited);
            setDescription(parsedDraft.description);
            setCategory(parsedDraft.category);
            setAudience(parsedDraft.audience);
            setStatus(parsedDraft.status);

            setHighlights(parsedDraft.highlights ?? []);

            setDetails(
              parsedDraft.details ?? {
                material: "",
                fit: "",
                careInstructions: [],
                activity: [],
              },
            );

            setSeo(
              parsedDraft.seo ?? {
                title: "",
                description: "",
              },
            );

            setIsFeatured(parsedDraft.isFeatured ?? false);
            setFeaturedOrder(parsedDraft.featuredOrder ?? "0");

            setImages(parsedDraft.images);
            setColors(parsedDraft.colors);
            setNewColor(parsedDraft.newColor);

            setSizes(parsedDraft.sizes);
            setNewSize(parsedDraft.newSize);
          }
        }
      } catch (error) {
        console.error("Unable to restore product draft:", error);
      } finally {
        const restoredCombinations = buildVariantCombinations(
          restoredColors,
          restoredSizes,
        );

        const completeVariantDrafts = ensureVariantDrafts(
          restoredCombinations,
          restoredVariantDrafts,
          restoredSlug,
        );

        setVariantDrafts(completeVariantDrafts);
        setIsDraftLoaded(true);
      }
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, []);

  useEffect(() => {
    if (!isDraftLoaded) return;

    const draft: ProductDraft = {
      version: 1,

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

    try {
      localStorage.setItem(PRODUCT_DRAFT_STORAGE_KEY, JSON.stringify(draft));
    } catch (error) {
      console.error("Unable to save product draft:", error);
    }
  }, [
    isDraftLoaded,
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

  useEffect(() => {
    return () => {
      imageUploadController.current?.abort();
    };
  }, []);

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
    const endIndex = startIndex + VARIANT_PAGE_SIZE;

    return combinations.slice(startIndex, endIndex);
  }, [combinations, safeVariantPage]);

  useEffect(() => {
    let cancelled = false;

    async function loadCategories() {
      try {
        setLoadingCategories(true);
        setCategoryError("");

        const response = await fetch("/api/categories", {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
        });

        // Handle expired authentication before parsing the response.
        if (response.status === 401) {
          window.location.replace(
            `/session/refresh?returnTo=${encodeURIComponent("/products/new")}`,
          );
          return;
        }

        // Parse the response safely.
        let result: unknown;

        try {
          result = await response.json();
        } catch {
          throw new Error(
            response.ok
              ? "The server returned an invalid response while loading categories."
              : `Unable to load categories (HTTP ${response.status}). Please try again.`,
          );
        }

        if (!response.ok || !isCategoryResponse(result)) {
          const message =
            typeof result === "object" &&
            result !== null &&
            "success" in result &&
            result.success !== true &&
            "message" in result &&
            typeof result.message === "string"
              ? result.message
              : `Unable to load categories. Unexpected server response (HTTP ${response.status}).`;

          throw new Error(message);
        }

        if (!cancelled) {
          setCategories(result.data.categories);
        }
      } catch (error) {
        if (!cancelled) {
          setCategoryError(
            error instanceof Error
              ? error.message
              : "Something went wrong while loading categories",
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingCategories(false);
        }
      }
    }

    loadCategories();

    return () => {
      cancelled = true;
    };
  }, [categoryRetryCount]);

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

    const cleanup = await cleanupUnusedCloudinaryImages("product", [publicId]);

    if (cleanup.failed.length > 0) {
      console.warn("Unable to clean up unused product image:", cleanup.failed);
      return;
    }

    uploadedImagePublicIds.current.delete(publicId);
  }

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

      const previousImage = images[index];

      const nextImages = images.map((image, imageIndex) =>
        imageIndex === index
          ? {
              ...image,
              url: uploadedImage.url,
              publicId: uploadedImage.publicId,
              width: uploadedImage.width,
              height: uploadedImage.height,
            }
          : image,
      );

      setImages(nextImages);

      if (previousImage) {
        void cleanupNewProductImageIfUnused(previousImage, nextImages);
      }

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
    setImages((current) => {
      if (current.length >= MAX_PRODUCT_IMAGES) {
        return current;
      }

      return [...current, { url: "", alt: "", color }];
    });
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

  function syncVariantDrafts(nextColors: string[], nextSizes: string[]) {
    const nextCombinations = buildVariantCombinations(nextColors, nextSizes);

    const nextDrafts = ensureVariantDrafts(
      nextCombinations,
      variantDrafts,
      slug,
    );

    setVariantDrafts(nextDrafts);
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

    // Images assigned to the removed color become shared images.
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

      // Prevent selecting more than MAX_PRODUCT_VARIANTS variants.
      if (field === "enabled" && value === true && !existingVariant?.enabled) {
        const enabledCount = combinations.reduce(
          (count, combination) =>
            count + (current[combination.key]?.enabled ? 1 : 0),
          0,
        );

        if (enabledCount >= MAX_PRODUCT_VARIANTS) {
          return current;
        }
      }

      if (!existingVariant) {
        return current;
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

  const enabledCombinations = combinations.filter(
    (combination) => variantDrafts[combination.key]?.enabled,
  );

  const selectedVariantCount = enabledCombinations.length;

  const skuCounts = new Map<string, number>();

  for (const combination of combinations) {
    const sku = variantDrafts[combination.key]?.sku.trim().toUpperCase();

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

    if (!sku) {
      return "SKU is required.";
    }

    if (sku.length > 64) {
      return "SKU cannot exceed 64 characters.";
    }

    if ((skuCounts.get(sku) ?? 0) > 1) {
      return "Duplicate SKU detected.";
    }

    const price = Number(variant.price);

    if (!variant.price.trim() || !Number.isFinite(price) || price <= 0) {
      return "Enter a valid selling price greater than zero.";
    }

    if (variant.compareAtPrice.trim()) {
      const compareAtPrice = Number(variant.compareAtPrice);

      if (!Number.isFinite(compareAtPrice) || compareAtPrice <= price) {
        return "Compare-at price must be greater than selling price.";
      }
    }

    const weightGrams = variant.weightGrams ?? "";

    if (
      !/^[1-9]\d*$/.test(weightGrams) ||
      !Number.isSafeInteger(Number(weightGrams))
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

  async function handleSubmit() {
    if (submissionLock.current) return;

    if (!isDraftLoaded) {
      setSubmissionError(
        "Product draft is still loading. Please wait before submitting.",
      );
      return;
    }

    if (isImageUploading) {
      setSubmissionError(
        "Please wait until the image upload is complete before creating the product.",
      );
      return;
    }

    setSubmissionError("");

    // 1. Validate basic product information.
    if (!name.trim() || !slug.trim() || !description.trim()) {
      setSubmissionError("Please complete all required product information.");
      return;
    }

    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug.trim())) {
      setSubmissionError("Please enter a valid product slug.");
      return;
    }

    if (!categories.some((item) => item._id === category)) {
      setSubmissionError("Please select a valid active category.");
      return;
    }

    if (!["women", "men", "unisex"].includes(audience)) {
      setSubmissionError("Please select a valid audience.");
      return;
    }

    if (!["draft", "active", "archived"].includes(status)) {
      setSubmissionError("Please select a valid product status.");
      return;
    }

    // 2. Validate product images.
    if (images.length < 1 || images.length > MAX_PRODUCT_IMAGES) {
      setSubmissionError("A product must have between 1 and 250 images.");
      return;
    }

    for (let index = 0; index < images.length; index++) {
      const image = images[index];

      if (!image.url.trim() || !image.alt.trim()) {
        setSubmissionError(
          `Please complete the URL and alt text for image ${index + 1}, or remove that image.`,
        );
        return;
      }

      try {
        const parsedUrl = new URL(image.url.trim());

        if (!["http:", "https:"].includes(parsedUrl.protocol)) {
          throw new Error("Invalid image protocol");
        }
      } catch {
        setSubmissionError(
          `Image ${index + 1} must have a valid HTTP or HTTPS URL.`,
        );
        return;
      }

      if (image.alt.trim().length > 200) {
        setSubmissionError(
          `Image ${index + 1} alt text cannot exceed 200 characters.`,
        );
        return;
      }

      if (image.color && !colors.includes(image.color)) {
        setSubmissionError(
          `Image ${index + 1} is assigned to an unavailable color.`,
        );
        return;
      }
    }

    // Ensure every current combination has an initialized draft.
    const missingVariantCount = combinations.filter(
      (combination) => !variantDrafts[combination.key],
    ).length;

    if (missingVariantCount > 0) {
      setSubmissionError(
        `${missingVariantCount} variant combination(s) are not initialized. Please wait and try again.`,
      );
      return;
    }

    // 3. Validate selected variants.
    if (selectedVariantCount < 1) {
      setSubmissionError("At least one variant must be selected.");
      return;
    }

    if (selectedVariantCount > MAX_PRODUCT_VARIANTS) {
      setSubmissionError(
        `A maximum of ${MAX_PRODUCT_VARIANTS} variants can be created.`,
      );
      return;
    }

    if (invalidVariantCount > 0) {
      setSubmissionError(
        `${invalidVariantCount} selected variant(s) contain invalid information. Please correct them before submitting.`,
      );
      return;
    }

    // 4. Build the backend-compatible payload.
    const variants = enabledCombinations.map((combination) => {
      const variant = variantDrafts[combination.key];

      return {
        sku: variant.sku.trim().toUpperCase(),

        ...(combination.size ? { size: combination.size } : {}),

        ...(combination.color ? { color: combination.color } : {}),

        price: Number(variant.price),

        costPrice: Number(variant.costPrice),

        ...(variant.compareAtPrice.trim()
          ? { compareAtPrice: Number(variant.compareAtPrice) }
          : {}),

        weightGrams: Number(variant.weightGrams),

        stock: Number(variant.stock),
      };
    });

    const payload = {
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
        ...(image.width ? { width: image.width } : {}),
        ...(image.height ? { height: image.height } : {}),
      })),

      options: {
        colors,
        sizes,
      },

      variants,

      highlights: highlights.map((item) => item.trim()).filter(Boolean),

      details: {
        ...(details.material.trim()
          ? { material: details.material.trim() }
          : {}),

        ...(details.fit.trim() ? { fit: details.fit.trim() } : {}),

        careInstructions: details.careInstructions
          .map((item) => item.trim())
          .filter(Boolean),

        activity: details.activity,
      },

      seo: {
        ...(seo.title.trim() ? { title: seo.title.trim() } : {}),

        ...(seo.description.trim()
          ? { description: seo.description.trim() }
          : {}),
      },

      isFeatured,

      featuredOrder: Number(featuredOrder || "0"),

      status,
    };

    // 5. Submit exactly once at a time.
    submissionLock.current = true;
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/products", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      // Handle expired authentication before parsing the response.
      if (response.status === 401) {
        window.location.replace(
          `/session/refresh?returnTo=${encodeURIComponent("/products/new")}`,
        );
        return;
      }

      // Parse the response safely.
      let result: unknown;

      try {
        result = await response.json();
      } catch {
        throw new Error(
          response.ok
            ? "The server returned an invalid response. Please try again."
            : `Product creation failed (HTTP ${response.status}). Please try again.`,
        );
      }

      // Validate the complete success contract.
      const isValidCreatedProduct =
        typeof result === "object" &&
        result !== null &&
        "success" in result &&
        result.success === true &&
        "data" in result &&
        typeof result.data === "object" &&
        result.data !== null &&
        "_id" in result.data &&
        typeof result.data._id === "string" &&
        /^[a-f\d]{24}$/i.test(result.data._id);

      if (!response.ok || response.status !== 201 || !isValidCreatedProduct) {
        const message =
          typeof result === "object" &&
          result !== null &&
          "success" in result &&
          result.success !== true &&
          "message" in result &&
          typeof result.message === "string"
            ? result.message
            : `Product creation failed. Unexpected server response (HTTP ${response.status}).`;

        throw new Error(message);
      }

      // Clean up newly uploaded images that were not included in the saved product.
      const retainedPublicIds = new Set(
        images
          .map((image) => image.publicId)
          .filter((publicId): publicId is string => Boolean(publicId)),
      );

      const orphanedPublicIds = [...uploadedImagePublicIds.current].filter(
        (publicId) => !retainedPublicIds.has(publicId),
      );

      if (orphanedPublicIds.length > 0) {
        const cleanup = await cleanupUnusedCloudinaryImages(
          "product",
          orphanedPublicIds,
        );

        if (cleanup.failed.length > 0) {
          console.warn(
            "Some unused product images could not be cleaned up:",
            cleanup.failed,
          );
        }
      }

      // 6. Clear the draft only after successful creation.
      try {
        localStorage.removeItem(PRODUCT_DRAFT_STORAGE_KEY);
      } catch (error) {
        console.error("Unable to clear product draft:", error);
      }

      // 7. Navigate to the product listing.
      router.push("/products");
      router.refresh();
    } catch (error) {
      setSubmissionError(
        error instanceof Error
          ? error.message
          : "Something went wrong while creating the product.",
      );
    } finally {
      submissionLock.current = false;
      setIsSubmitting(false);
    }
  }

  async function handleCancel() {
    if (isSubmitting || isImageUploading || submissionLock.current) return;

    const publicIds = [...uploadedImagePublicIds.current];

    if (publicIds.length > 0) {
      const cleanup = await cleanupUnusedCloudinaryImages("product", publicIds);

      if (cleanup.failed.length > 0) {
        setSubmissionError(
          "Some uploaded images could not be deleted. Please try cancelling again.",
        );
        console.warn("Product image cleanup failed:", cleanup.failed);
        return;
      }

      uploadedImagePublicIds.current.clear();
    }

    try {
      localStorage.removeItem(PRODUCT_DRAFT_STORAGE_KEY);
    } catch (error) {
      console.error("Unable to clear product draft:", error);
    }

    router.push("/products");
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void handleSubmit();
      }}
      className="mx-auto w-full max-w-7xl space-y-6 sm:px-4 sm:py- lg:px-8"
    >
      {/* Page header */}
      <header>
        <Link
          href="/products"
          onClick={(event) => {
            event.preventDefault();
            void handleCancel();
          }}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#77766f] transition-colors hover:text-[#171717]"
        >
          <span aria-hidden="true">
            <MdOutlineKeyboardDoubleArrowLeft size={22} />
          </span>
          Back to Products
        </Link>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className=" text-3xl font-bold tracking-tight text-[#171717] sm:text-4xl">
              Create Product
            </h1>

            <p className="mt-2 max-w-xl text-sm leading-6 text-[#77766f]">
              Add product information, images, variations and inventory details
              to create a complete product listing.
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs text-[#77766f]">
            <span className="text-base font-semibold text-red-500">*</span>
            Required fields
          </div>
        </div>
      </header>

      {/* Product form sections */}
      <main className="space-y-6">
        <BasicInformationSection
          name={name}
          slug={slug}
          description={description}
          category={category}
          audience={audience}
          status={status}
          categories={categories}
          loadingCategories={loadingCategories}
          categoryError={categoryError}
          onNameChange={handleNameChange}
          onSlugChange={handleSlugChange}
          onDescriptionChange={setDescription}
          onCategoryChange={setCategory}
          onAudienceChange={setAudience}
          onStatusChange={setStatus}
          onRetryCategories={() =>
            setCategoryRetryCount((current) => current + 1)
          }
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
          onCancelUpload={() => {
            imageUploadController.current?.abort();
          }}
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
          onPageChange={(page) => {
            setCurrentVariantPage(
              Math.max(1, Math.min(totalVariantPages, page)),
            );
          }}
          onUpdateVariant={updateVariant}
        />
      </main>

      {/* Form actions */}
      <FormActionsSection
        isSubmitting={isSubmitting}
        isImageUploading={isImageUploading}
        loadingCategories={loadingCategories}
        isDraftLoaded={isDraftLoaded}
        submissionError={submissionError}
        onCancel={() => void handleCancel()}
      />
    </form>
  );
}
