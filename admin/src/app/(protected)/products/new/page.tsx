"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

interface Category {
  _id: string;
  name: string;
  slug: string;
  isActive: boolean;
}

interface ProductImage {
  url: string;
  alt: string;
  color: string;
}

const MAX_PRODUCT_IMAGES = 250;

interface CategoryResponse {
  success: boolean;
  message?: string;
  data?: {
    categories: Category[];
  };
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

export default function NewProductPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [categoryError, setCategoryError] = useState("");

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

        const result: CategoryResponse = await response.json();

        if (response.status === 401) {
          window.location.replace(
            `/session/refresh?returnTo=${encodeURIComponent("/products/new")}`,
          );
          return;
        }

        if (!response.ok || !result.success || !result.data) {
          throw new Error(result.message || "Unable to load categories");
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
  }, []);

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

  function updateImage(
    index: number,
    field: keyof ProductImage,
    value: string,
  ) {
    setImages((current) =>
      current.map((image, imageIndex) =>
        imageIndex === index ? { ...image, [field]: value } : image,
      ),
    );
  }

  function addImage() {
    setImages((current) => {
      if (current.length >= MAX_PRODUCT_IMAGES) {
        return current;
      }

      return [...current, { url: "", alt: "", color: "" }];
    });
  }

  function removeImage(index: number) {
    setImages((current) =>
      current.filter((_, imageIndex) => imageIndex !== index),
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 p-6">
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
        <div>
          <h2 className="text-lg font-semibold text-gray-900">
            Basic Information
          </h2>

          <p className="mt-1 text-sm text-gray-500">
            Provide the essential details of your product.
          </p>
        </div>

        <div className="space-y-2">
          <label
            htmlFor="product-name"
            className="block text-sm font-medium text-gray-700"
          >
            Product Name *
          </label>

          <input
            id="product-name"
            type="text"
            value={name}
            onChange={(event) => handleNameChange(event.target.value)}
            maxLength={160}
            required
            placeholder="Enter product name"
            className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none focus:border-gray-900"
          />
        </div>

        <div className="space-y-2">
          <label
            htmlFor="product-slug"
            className="block text-sm font-medium text-gray-700"
          >
            Product Slug *
          </label>

          <input
            id="product-slug"
            type="text"
            value={slug}
            onChange={(event) => handleSlugChange(event.target.value)}
            maxLength={180}
            required
            placeholder="product-slug"
            className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none focus:border-gray-900"
          />

          <p className="text-xs text-gray-500">
            Automatically generated from the product name. You can edit it.
          </p>
        </div>

        <div className="space-y-2">
          <label
            htmlFor="product-description"
            className="block text-sm font-medium text-gray-700"
          >
            Description *
          </label>

          <textarea
            id="product-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            minLength={1}
            maxLength={10000}
            rows={5}
            required
            placeholder="Describe your product..."
            className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none focus:border-gray-900"
          />

          <p className="text-right text-xs text-gray-500">
            {description.length}/10000
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-2">
            <label
              htmlFor="product-category"
              className="block text-sm font-medium text-gray-700"
            >
              Category *
            </label>

            <select
              id="product-category"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              disabled={loadingCategories || categories.length === 0}
              required
              className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm outline-none focus:border-gray-900 disabled:bg-gray-100"
            >
              <option value="">
                {loadingCategories
                  ? "Loading categories..."
                  : "Select a category"}
              </option>

              {categories.map((item) => (
                <option key={item._id} value={item._id}>
                  {item.name}
                </option>
              ))}
            </select>

            {categoryError && (
              <p className="text-sm text-red-600">{categoryError}</p>
            )}

            {!loadingCategories &&
              !categoryError &&
              categories.length === 0 && (
                <p className="text-sm text-amber-600">
                  No active categories available.
                </p>
              )}
          </div>

          <div className="space-y-2">
            <label
              htmlFor="product-audience"
              className="block text-sm font-medium text-gray-700"
            >
              Audience *
            </label>

            <select
              id="product-audience"
              value={audience}
              onChange={(event) => setAudience(event.target.value)}
              className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm outline-none focus:border-gray-900"
            >
              <option value="women">Women</option>
              <option value="men">Men</option>
              <option value="unisex">Unisex</option>
            </select>
          </div>
        </div>

        <div className="space-y-2">
          <label
            htmlFor="product-status"
            className="block text-sm font-medium text-gray-700"
          >
            Product Status *
          </label>

          <select
            id="product-status"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm outline-none focus:border-gray-900"
          >
            <option value="draft">Draft</option>
            <option value="active">Active</option>
            <option value="archived">Archived</option>
          </select>
        </div>

        <section className="space-y-6 rounded-xl border border-gray-200 bg-white p-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">
                Product Images
              </h2>

              <p className="mt-1 text-sm text-gray-500">
                <p className="mt-1 text-sm text-gray-500">
                  Add product images and organize them by color. Leave the color
                  empty for images shared across all color variants.
                </p>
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

                <input
                  id={`image-url-${index}`}
                  type="url"
                  value={image.url}
                  onChange={(event) =>
                    updateImage(index, "url", event.target.value)
                  }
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

                <input
                  id={`image-color-${index}`}
                  type="text"
                  value={image.color}
                  onChange={(event) =>
                    updateImage(index, "color", event.target.value)
                  }
                  maxLength={60}
                  placeholder="e.g. black"
                  className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none focus:border-gray-900"
                />
              </div>
            </div>
          ))}

          <button
            type="button"
            onClick={addImage}
            disabled={images.length >= MAX_PRODUCT_IMAGES}
            className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            + Add Another Image
          </button>

          {images.length >= MAX_PRODUCT_IMAGES && (
            <p className="text-sm text-amber-600">
              Maximum of {MAX_PRODUCT_IMAGES} images reached for this product.
            </p>
          )}
        </section>
      </section>

      <div className="flex justify-end">
        <Link
          href="/products"
          className="rounded-lg border border-gray-300 px-5 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          Cancel
        </Link>
      </div>
    </div>
  );
}
