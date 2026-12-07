"use client";

import Image from "next/image";
import type { ImageUploadState, ProductImage } from "@/types/product-form";
import { MAX_PRODUCT_IMAGES } from "@/constants/product-form";

interface ProductImagesSectionProps {
  images: ProductImage[];
  colors: string[];
  imageUploadStates: Record<number, ImageUploadState>;
  isImageUploading: boolean;
  onUploadImage: (index: number, file?: File) => void;
  onUpdateImage: (
    index: number,
    field: keyof ProductImage,
    value: string,
  ) => void;
  onAddImage: (color?: string) => void;
  onRemoveImage: (index: number) => void;
  onCancelUpload: () => void;
}

export default function ProductImagesSection({
  images,
  colors,
  imageUploadStates,
  isImageUploading,
  onUploadImage,
  onUpdateImage,
  onAddImage,
  onRemoveImage,
  onCancelUpload,
}: ProductImagesSectionProps) {
  const sharedImageCount = images.filter((image) => !image.color).length;

  function formatColorName(color: string) {
    return color.replace(/\b\w/g, (character) => character.toUpperCase());
  }

  const canAddImage = !isImageUploading && images.length < MAX_PRODUCT_IMAGES;

  return (
    <section className="space-y-6 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
      {/* Section heading */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold tracking-tight text-gray-950">
              Product Images
            </h2>

            <span className="rounded-full bg-violet-50 px-2.5 py-1 text-xs font-medium text-violet-700">
              Gallery
            </span>
          </div>

          <p className="mt-1.5 max-w-2xl text-sm leading-6 text-gray-500">
            Upload clear product photos and organize them by color. Images
            without an associated color will be shared across all variants.
          </p>
        </div>

        <div className="inline-flex w-fit items-center gap-2 rounded-lg bg-gray-50 px-3 py-2 text-sm">
          <span className="font-semibold tabular-nums text-gray-900">
            {images.length}
          </span>
          <span className="text-gray-500">/ {MAX_PRODUCT_IMAGES} images</span>
        </div>
      </div>

      {/* Image cards */}
      <div className="space-y-5">
        {images.map((image, index) => {
          const uploadState = imageUploadStates[index];
          const isUploading = uploadState?.status === "uploading";

          return (
            <article
              key={index}
              className="overflow-hidden rounded-xl border border-gray-200 bg-white"
            >
              {/* Card heading */}
              <div className="flex items-center justify-between gap-3 border-b border-gray-100 bg-gray-50/70 px-4 py-3 sm:px-5">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-7 items-center justify-center rounded-lg bg-gray-900 text-xs font-semibold text-white">
                    {String(index + 1).padStart(2, "0")}
                  </span>

                  <div>
                    <h3 className="text-sm font-semibold text-gray-900">
                      Image {index + 1}
                    </h3>

                    {index === 0 && (
                      <p className="text-xs text-gray-500">
                        Primary product image
                      </p>
                    )}
                  </div>

                  {uploadState?.status === "uploaded" && (
                    <span className="rounded-full bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700">
                      Uploaded
                    </span>
                  )}
                </div>

                {images.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onRemoveImage(index)}
                    disabled={isImageUploading}
                    className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Remove
                  </button>
                )}
              </div>

              {/* Preview and image controls */}
              <div className="grid gap-5 p-4 sm:p-5 lg:grid-cols-[minmax(220px,0.8fr)_minmax(0,1.2fr)]">
                {/* Image preview */}
                <div className="space-y-3">
                  <div className="relative flex aspect-4/5 max-h-90 items-center justify-center overflow-hidden rounded-xl border border-dashed border-gray-300 bg-gray-50">
                    {image.url ? (
                      <Image
                        src={image.url}
                        alt={image.alt || `Product image ${index + 1}`}
                        fill
                        unoptimized
                        sizes="(max-width: 1024px) 100vw, 320px"
                        className="object-contain p-2"
                      />
                    ) : (
                      <div className="flex flex-col items-center px-5 text-center">
                        <div className="mb-3 flex size-14 items-center justify-center rounded-2xl bg-white shadow-sm">
                          <svg
                            aria-hidden="true"
                            viewBox="0 0 24 24"
                            fill="none"
                            className="size-7 text-gray-400"
                          >
                            <rect
                              x="3"
                              y="3"
                              width="18"
                              height="18"
                              rx="3"
                              stroke="currentColor"
                              strokeWidth="1.5"
                            />
                            <circle
                              cx="8.5"
                              cy="8.5"
                              r="1.5"
                              stroke="currentColor"
                              strokeWidth="1.5"
                            />
                            <path
                              d="m21 15-5-5L5 21"
                              stroke="currentColor"
                              strokeWidth="1.5"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </div>

                        <p className="text-sm font-medium text-gray-700">
                          Image preview
                        </p>

                        <p className="mt-1 text-xs leading-5 text-gray-500">
                          Upload an image or enter an image URL to see the
                          preview here.
                        </p>
                      </div>
                    )}
                  </div>

                  {image.publicId && (
                    <div className="space-y-1 rounded-lg bg-gray-50 px-3 py-2">
                      <p className="break-all text-xs text-gray-500">
                        Cloudinary ID: {image.publicId}
                      </p>

                      {image.width && image.height && (
                        <p className="text-xs text-gray-500">
                          Dimensions: {image.width} × {image.height}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Upload and image details */}
                <div className="min-w-0 space-y-5">
                  {/* Upload area */}
                  <div className="space-y-3">
                    <div>
                      <p className="text-sm font-semibold text-gray-900">
                        Upload product photo
                      </p>

                      <p className="mt-1 text-xs leading-5 text-gray-500">
                        Choose a high-quality image. JPEG, PNG or WebP, up to 10
                        MB.
                      </p>
                    </div>

                    <label
                      htmlFor={`image-upload-${index}`}
                      className={`flex min-h-24 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-violet-300 bg-violet-50/50 px-4 py-4 text-center transition hover:border-violet-400 hover:bg-violet-50 ${
                        isImageUploading
                          ? "pointer-events-none cursor-not-allowed opacity-50"
                          : ""
                      }`}
                    >
                      <span className="mb-2 flex size-9 items-center justify-center rounded-full bg-white text-violet-700 shadow-sm">
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 24 24"
                          fill="none"
                          className="size-5"
                        >
                          <path
                            d="M12 16V4m0 0L7 9m5-5 5 5M4 16.5v2A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5v-2"
                            stroke="currentColor"
                            strokeWidth="1.7"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </span>

                      <span className="text-sm font-semibold text-violet-800">
                        Choose image from device
                      </span>

                      <span className="mt-1 text-xs text-gray-500">
                        Select JPEG, PNG or WebP
                      </span>
                    </label>

                    <input
                      id={`image-upload-${index}`}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={isImageUploading}
                      onChange={(event) => {
                        const file = event.target.files?.[0];

                        onUploadImage(index, file);

                        event.currentTarget.value = "";
                      }}
                      className="sr-only"
                    />

                    {/* Upload progress */}
                    {isUploading && (
                      <div className="space-y-2 rounded-lg border border-violet-100 bg-violet-50/50 p-3">
                        <div className="flex items-center justify-between gap-3">
                          <p className="text-xs font-medium text-violet-900">
                            Uploading image...
                          </p>

                          <p className="text-xs font-semibold tabular-nums text-violet-800">
                            {uploadState.progress}%
                          </p>
                        </div>

                        <div
                          className="h-2 overflow-hidden rounded-full bg-violet-100"
                          role="progressbar"
                          aria-label={`Uploading image ${index + 1}`}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={uploadState.progress}
                        >
                          <div
                            className="h-full rounded-full bg-violet-600 transition-all duration-200"
                            style={{
                              width: `${uploadState.progress}%`,
                            }}
                          />
                        </div>

                        <button
                          type="button"
                          onClick={onCancelUpload}
                          className="text-xs font-medium text-red-600 transition hover:text-red-700"
                        >
                          Cancel upload
                        </button>
                      </div>
                    )}

                    {uploadState?.status === "uploaded" && (
                      <p className="flex items-center gap-2 text-xs font-medium text-emerald-700">
                        <span className="flex size-4 items-center justify-center rounded-full bg-emerald-100">
                          ✓
                        </span>
                        Image uploaded successfully.
                      </p>
                    )}

                    {uploadState?.status === "error" && (
                      <p
                        role="alert"
                        className="text-xs leading-5 text-red-600"
                      >
                        {uploadState.error}
                      </p>
                    )}
                  </div>

                  {/* Image URL */}
                  <div className="space-y-2">
                    <label
                      htmlFor={`image-url-${index}`}
                      className="block text-sm font-medium text-gray-800"
                    >
                      Image URL
                      <span className="ml-1 text-red-500">*</span>
                    </label>

                    <input
                      id={`image-url-${index}`}
                      type="url"
                      value={image.url}
                      onChange={(event) =>
                        onUpdateImage(index, "url", event.target.value)
                      }
                      disabled={isImageUploading}
                      required
                      placeholder="https://example.com/product-image.jpg"
                      className="w-full rounded-lg border border-gray-200 bg-white px-3.5 py-3 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-violet-400 focus:ring-2 focus:ring-violet-100 disabled:bg-gray-50"
                    />

                    <p className="text-xs text-gray-500">
                      Alternatively, paste a publicly accessible image URL.
                    </p>
                  </div>

                  {/* Alternative text */}
                  <div className="space-y-2">
                    <label
                      htmlFor={`image-alt-${index}`}
                      className="block text-sm font-medium text-gray-800"
                    >
                      Alternative Text
                      <span className="ml-1 text-red-500">*</span>
                    </label>

                    <input
                      id={`image-alt-${index}`}
                      type="text"
                      value={image.alt}
                      onChange={(event) =>
                        onUpdateImage(index, "alt", event.target.value)
                      }
                      maxLength={200}
                      required
                      placeholder="e.g. Black oversized fitness t-shirt"
                      className="w-full rounded-lg border border-gray-200 bg-white px-3.5 py-3 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-violet-400 focus:ring-2 focus:ring-violet-100"
                    />

                    <p className="text-right text-xs tabular-nums text-gray-400">
                      {image.alt.length}/200
                    </p>
                  </div>

                  {/* Associated color */}
                  <div className="space-y-2">
                    <label
                      htmlFor={`image-color-${index}`}
                      className="block text-sm font-medium text-gray-800"
                    >
                      Associated Color
                      <span className="ml-1 font-normal text-gray-400">
                        (Optional)
                      </span>
                    </label>

                    <select
                      id={`image-color-${index}`}
                      value={image.color}
                      onChange={(event) =>
                        onUpdateImage(index, "color", event.target.value)
                      }
                      className="w-full rounded-lg border border-gray-200 bg-white px-3.5 py-3 text-sm text-gray-900 outline-none transition focus:border-violet-400 focus:ring-2 focus:ring-violet-100"
                    >
                      <option value="">Shared Image (All Colors)</option>

                      {colors.map((color) => (
                        <option key={color} value={color}>
                          {formatColorName(color)}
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
              </div>
            </article>
          );
        })}
      </div>

      {/* Add images */}
      <div className="space-y-4 border-t border-gray-100 pt-5">
        <div>
          <h3 className="text-sm font-semibold text-gray-900">
            Add another image
          </h3>

          <p className="mt-1 text-xs leading-5 text-gray-500">
            Add a shared gallery image or assign a new image to a specific
            color.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => onAddImage()}
            disabled={!canAddImage}
            className="inline-flex items-center gap-2 rounded-lg bg-gray-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span aria-hidden="true" className="text-lg leading-none">
              +
            </span>
            Add Another Image
          </button>

          {colors.map((color) => (
            <button
              key={color}
              type="button"
              onClick={() => onAddImage(color)}
              disabled={!canAddImage}
              className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3.5 py-2.5 text-sm font-medium text-gray-700 transition hover:border-violet-200 hover:bg-violet-50 hover:text-violet-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span aria-hidden="true" className="text-base leading-none">
                +
              </span>
              {formatColorName(color)}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-gray-500">
          <span>Shared: {sharedImageCount}</span>

          {colors.map((color) => (
            <span key={color}>
              {formatColorName(color)}:{" "}
              {images.filter((image) => image.color === color).length}
            </span>
          ))}
        </div>
      </div>

      {images.length >= MAX_PRODUCT_IMAGES && (
        <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Maximum of {MAX_PRODUCT_IMAGES} images reached for this product.
        </p>
      )}
    </section>
  );
}
