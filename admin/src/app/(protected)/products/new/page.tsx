"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { uploadProductImage } from "@/lib/cloudinary-upload";
import type {
  Category,
  ProductImage,
  ImageUploadState,
  VariantDraft,
  ProductDraft,
} from "@/types/product-form";

import {
  MAX_PRODUCT_IMAGES,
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

  const [currentVariantPage, setCurrentVariantPage] = useState(1);

  const [isDraftLoaded, setIsDraftLoaded] = useState(false);

  const [imageUploadStates, setImageUploadStates] = useState<
    Record<number, ImageUploadState>
  >({});

  const [isImageUploading, setIsImageUploading] = useState(false);

  const imageUploadController = useRef<AbortController | null>(null);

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
    setImages((current) =>
      current.map((image, imageIndex) => {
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
      }),
    );

    if (field === "url") {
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

    setImages((current) =>
      current.filter((_, imageIndex) => imageIndex !== index),
    );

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

      // Prevent selecting more than 100 variants.
      if (field === "enabled" && value === true && !existingVariant?.enabled) {
        const enabledCount = combinations.reduce(
          (count, combination) =>
            count + (current[combination.key]?.enabled ? 1 : 0),
          0,
        );

        if (enabledCount >= 100) {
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

    if (selectedVariantCount > 100) {
      setSubmissionError("A maximum of 100 variants can be created.");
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

        ...(variant.compareAtPrice.trim()
          ? { compareAtPrice: Number(variant.compareAtPrice) }
          : {}),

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

      variants,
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

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void handleSubmit();
      }}
      className="mx-auto w-full max-w-5xl space-y-8 p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/products"
            className="text-sm text-gray-500 hover:text-gray-900"
          >
            ← Back to Products
          </Link>

          <h1 className="mt-3 text-2xl font-semibold text-gray-900">
            Create Product
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            Add the basic information for your new product.
          </p>
        </div>
      </div>

      <section className="space-y-6 rounded-xl border border-gray-200 bg-white p-6">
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

        <section className="space-y-6 rounded-xl border border-gray-200 bg-white p-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">
                Product Images
              </h2>

              <p className="mt-1 text-sm text-gray-500">
                Add product images and organize them by color. Leave the color
                empty for images shared across all color variants.
              </p>
            </div>

            <span className="text-sm text-gray-500">
              {images.length}/{MAX_PRODUCT_IMAGES} images
            </span>
          </div>

          {images.map((image, index) => (
            <div
              key={index}
              className="space-y-4 rounded-lg border border-gray-200 p-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-gray-800">
                  Image {index + 1}
                  {index === 0 && (
                    <span className="ml-2 text-xs font-normal text-gray-500">
                      Required
                    </span>
                  )}
                </h3>

                {images.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeImage(index)}
                    disabled={isImageUploading}
                    className="text-sm text-red-600 hover:text-red-700"
                  >
                    Remove
                  </button>
                )}
              </div>

              <div className="space-y-2">
                <label
                  htmlFor={`image-url-${index}`}
                  className="block text-sm font-medium text-gray-700"
                >
                  Image URL *
                </label>

                <div className="space-y-3">
                  <label
                    htmlFor={`image-upload-${index}`}
                    className="block text-sm font-medium text-gray-700"
                  >
                    Upload Image
                  </label>

                  <input
                    id={`image-upload-${index}`}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={isImageUploading}
                    onChange={(event) => {
                      const file = event.target.files?.[0];

                      void handleImageUpload(index, file);

                      event.currentTarget.value = "";
                    }}
                    className="block w-full text-sm text-gray-600 file:mr-4 file:rounded-lg file:border-0 file:bg-gray-100 file:px-4 file:py-2.5 file:text-sm file:font-medium file:text-gray-700 hover:file:bg-gray-200 disabled:opacity-50"
                  />

                  <p className="text-xs text-gray-500">
                    JPEG, PNG or WebP. Maximum file size: 10 MB.
                  </p>

                  {imageUploadStates[index]?.status === "uploading" && (
                    <div className="space-y-2">
                      <div
                        className="h-2 overflow-hidden rounded-full bg-gray-200"
                        role="progressbar"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={imageUploadStates[index].progress}
                      >
                        <div
                          className="h-full rounded-full bg-gray-900 transition-all"
                          style={{
                            width: `${imageUploadStates[index].progress}%`,
                          }}
                        />
                      </div>

                      <div className="flex items-center justify-between">
                        <p className="text-xs text-gray-600">
                          Uploading... {imageUploadStates[index].progress}%
                        </p>

                        <button
                          type="button"
                          onClick={() => imageUploadController.current?.abort()}
                          className="text-xs font-medium text-red-600 hover:text-red-700"
                        >
                          Cancel Upload
                        </button>
                      </div>
                    </div>
                  )}

                  {imageUploadStates[index]?.status === "uploaded" && (
                    <p className="text-sm text-green-700">
                      Image uploaded successfully.
                    </p>
                  )}

                  {imageUploadStates[index]?.status === "error" && (
                    <p role="alert" className="text-sm text-red-600">
                      {imageUploadStates[index].error}
                    </p>
                  )}

                  {image.url && (
                    <div className="overflow-hidden rounded-lg border border-gray-200 p-2">
                      <Image
                        src={image.url}
                        alt={image.alt || `Product image ${index + 1}`}
                        width={240}
                        height={240}
                        unoptimized
                        className="h-40 w-40 rounded-md object-cover"
                      />

                      {image.publicId && (
                        <p className="mt-2 break-all text-xs text-gray-500">
                          Cloudinary ID: {image.publicId}
                        </p>
                      )}

                      {image.width && image.height && (
                        <p className="mt-1 text-xs text-gray-500">
                          {image.width} × {image.height}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <input
                  id={`image-url-${index}`}
                  type="url"
                  value={image.url}
                  onChange={(event) =>
                    updateImage(index, "url", event.target.value)
                  }
                  disabled={isImageUploading}
                  required
                  placeholder="https://example.com/product-image.jpg"
                  className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none focus:border-gray-900"
                />
              </div>

              <div className="space-y-2">
                <label
                  htmlFor={`image-alt-${index}`}
                  className="block text-sm font-medium text-gray-700"
                >
                  Alternative Text *
                </label>

                <input
                  id={`image-alt-${index}`}
                  type="text"
                  value={image.alt}
                  onChange={(event) =>
                    updateImage(index, "alt", event.target.value)
                  }
                  maxLength={200}
                  required
                  placeholder="e.g. black, navy blue, red"
                  className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none focus:border-gray-900"
                />
              </div>

              <div className="space-y-2">
                <label
                  htmlFor={`image-color-${index}`}
                  className="block text-sm font-medium text-gray-700"
                >
                  Associated Color
                  <span className="ml-1 font-normal text-gray-400">
                    (Optional — leave empty for shared images)
                  </span>
                </label>

                <select
                  id={`image-color-${index}`}
                  value={image.color}
                  onChange={(event) =>
                    updateImage(index, "color", event.target.value)
                  }
                  className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm outline-none focus:border-gray-900"
                >
                  <option value="">Shared Image (All Colors)</option>

                  {colors.map((color) => (
                    <option key={color} value={color}>
                      {color.replace(/\b\w/g, (character) =>
                        character.toUpperCase(),
                      )}
                    </option>
                  ))}
                </select>

                {colors.length === 0 && (
                  <p className="text-xs text-gray-500">
                    Add product colors above to assign images to specific
                    colors.
                  </p>
                )}
              </div>
            </div>
          ))}

          <div className="space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-gray-800">
                Add Gallery Images
              </h3>

              <p className="mt-1 text-xs text-gray-500">
                Add multiple images for each color or add images shared across
                all colors.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => addImage()}
                disabled={
                  isImageUploading || images.length >= MAX_PRODUCT_IMAGES
                }
                className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                + Add Shared Image
              </button>

              {colors.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => addImage(color)}
                  disabled={
                    isImageUploading || images.length >= MAX_PRODUCT_IMAGES
                  }
                  className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  + Add{" "}
                  {color.replace(/\b\w/g, (character) =>
                    character.toUpperCase(),
                  )}{" "}
                  Image
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-gray-500">
              <span>
                Shared: {images.filter((image) => !image.color).length}
              </span>

              {colors.map((color) => (
                <span key={color}>
                  {color.replace(/\b\w/g, (character) =>
                    character.toUpperCase(),
                  )}
                  : {images.filter((image) => image.color === color).length}
                </span>
              ))}
            </div>
          </div>

          {images.length >= MAX_PRODUCT_IMAGES && (
            <p className="text-sm text-amber-600">
              Maximum of {MAX_PRODUCT_IMAGES} images reached for this product.
            </p>
          )}
        </section>

        <section className="space-y-6 rounded-xl border border-gray-200 bg-white p-6">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              Variant Matrix
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              Manage the individual SKU, pricing and inventory for every
              available product combination.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg bg-gray-50 p-4">
              <p className="text-xs text-gray-500">Possible Combinations</p>
              <p className="mt-1 text-xl font-semibold text-gray-900">
                {combinations.length}
              </p>
            </div>

            <div className="rounded-lg bg-gray-50 p-4">
              <p className="text-xs text-gray-500">Selected Variants</p>
              <p className="mt-1 text-xl font-semibold text-gray-900">
                {selectedVariantCount}/100
              </p>
            </div>

            <div className="rounded-lg bg-gray-50 p-4">
              <p className="text-xs text-gray-500">Invalid Variants</p>
              <p className="mt-1 text-xl font-semibold text-gray-900">
                {invalidVariantCount}
              </p>
            </div>
          </div>

          {combinations.length > 100 && (
            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-700">
              This product has more than 100 possible combinations. Only 100
              variants can be selected because of the backend limit. Disable
              unwanted combinations before selecting others.
            </p>
          )}

          {selectedVariantCount === 0 && (
            <p className="rounded-lg bg-red-50 p-3 text-sm text-red-600">
              At least one variant must be selected.
            </p>
          )}

          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-200 p-4">
              <p className="text-sm text-gray-600">
                Showing {(safeVariantPage - 1) * VARIANT_PAGE_SIZE + 1}
                {" – "}
                {Math.min(
                  safeVariantPage * VARIANT_PAGE_SIZE,
                  combinations.length,
                )}
                {" of "}
                {combinations.length} combinations
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setCurrentVariantPage((current) => Math.max(1, current - 1))
                  }
                  disabled={safeVariantPage <= 1}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Previous
                </button>

                <span className="min-w-20 text-center text-sm text-gray-600">
                  Page {safeVariantPage} of {totalVariantPages}
                </span>

                <button
                  type="button"
                  onClick={() =>
                    setCurrentVariantPage((current) =>
                      Math.min(totalVariantPages, current + 1),
                    )
                  }
                  disabled={safeVariantPage >= totalVariantPages}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
            {paginatedCombinations.map((combination, index) => {
              const variantNumber =
                (safeVariantPage - 1) * VARIANT_PAGE_SIZE + index + 1;
              const variant = variantDrafts[combination.key];

              if (!variant) {
                return null;
              }

              const error = variant.enabled
                ? getVariantError(combination.key)
                : "";

              const title =
                [
                  combination.color
                    ? combination.color.replace(/\b\w/g, (character) =>
                        character.toUpperCase(),
                      )
                    : "",
                  combination.size,
                ]
                  .filter(Boolean)
                  .join(" / ") || "Default Variant";

              return (
                <div
                  key={combination.key}
                  className={`space-y-4 rounded-lg border p-4 ${
                    variant.enabled
                      ? "border-gray-200"
                      : "border-gray-100 bg-gray-50"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={variant.enabled}
                        disabled={
                          !variant.enabled && selectedVariantCount >= 100
                        }
                        onChange={(event) =>
                          updateVariant(
                            combination.key,
                            "enabled",
                            event.target.checked,
                          )
                        }
                        className="h-4 w-4 rounded border-gray-300"
                      />

                      <div>
                        <h3 className="text-sm font-semibold text-gray-900">
                          {title}
                        </h3>

                        <p className="text-xs text-gray-500">
                          Variant {variantNumber}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`rounded-full px-3 py-1 text-xs font-medium ${
                        variant.enabled
                          ? error
                            ? "bg-red-50 text-red-600"
                            : "bg-green-50 text-green-700"
                          : "bg-gray-200 text-gray-500"
                      }`}
                    >
                      {!variant.enabled
                        ? "Excluded"
                        : error
                          ? "Needs Attention"
                          : "Valid"}
                    </span>
                  </div>

                  {variant.enabled && (
                    <>
                      <div className="grid gap-4 md:grid-cols-2">
                        <div className="space-y-2">
                          <label
                            htmlFor={`variant-sku-${variantNumber}`}
                            className="block text-sm font-medium text-gray-700"
                          >
                            SKU *
                          </label>

                          <input
                            id={`variant-sku-${variantNumber}`}
                            type="text"
                            value={variant.sku}
                            onChange={(event) =>
                              updateVariant(
                                combination.key,
                                "sku",
                                event.target.value.toUpperCase(),
                              )
                            }
                            maxLength={64}
                            className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-gray-900"
                          />
                        </div>

                        <div className="space-y-2">
                          <label
                            htmlFor={`variant-price-${variantNumber}`}
                            className="block text-sm font-medium text-gray-700"
                          >
                            Selling Price (BDT) *
                          </label>

                          <input
                            id={`variant-price-${variantNumber}`}
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={variant.price}
                            onChange={(event) =>
                              updateVariant(
                                combination.key,
                                "price",
                                event.target.value,
                              )
                            }
                            placeholder="e.g. 1200"
                            className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-gray-900"
                          />
                        </div>

                        <div className="space-y-2">
                          <label
                            htmlFor={`variant-compare-${variantNumber}`}
                            className="block text-sm font-medium text-gray-700"
                          >
                            Compare-at Price (BDT)
                          </label>

                          <input
                            id={`variant-compare-${variantNumber}`}
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={variant.compareAtPrice}
                            onChange={(event) =>
                              updateVariant(
                                combination.key,
                                "compareAtPrice",
                                event.target.value,
                              )
                            }
                            placeholder="Optional"
                            className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-gray-900"
                          />
                        </div>

                        <div className="space-y-2">
                          <label
                            htmlFor={`variant-stock-${variantNumber}`}
                            className="block text-sm font-medium text-gray-700"
                          >
                            Stock Quantity *
                          </label>

                          <input
                            id={`variant-stock-${variantNumber}`}
                            type="number"
                            min="0"
                            step="1"
                            value={variant.stock}
                            onChange={(event) =>
                              updateVariant(
                                combination.key,
                                "stock",
                                event.target.value,
                              )
                            }
                            className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-gray-900"
                          />
                        </div>
                      </div>

                      {error && <p className="text-sm text-red-600">{error}</p>}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </section>

      <div className="space-y-4">
        {submissionError && (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            {submissionError}
          </p>
        )}

        <div className="flex flex-wrap justify-end gap-3">
          <Link
            href="/products"
            className="rounded-lg border border-gray-300 px-5 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </Link>

          <button
            type="submit"
            disabled={
              isSubmitting ||
              isImageUploading ||
              loadingCategories ||
              !isDraftLoaded
            }
            className="rounded-lg bg-gray-900 px-6 py-3 text-sm font-medium text-white hover:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSubmitting ? "Creating Product..." : "Create Product"}
          </button>
        </div>
      </div>
    </form>
  );
}
