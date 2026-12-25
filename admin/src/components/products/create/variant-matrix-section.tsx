"use client";

import type { VariantCombination, VariantDraft } from "@/types/product-form";

import {
  MAX_PRODUCT_VARIANTS,
  VARIANT_PAGE_SIZE,
} from "@/constants/product-form";

interface VariantMatrixSectionProps {
  combinations: VariantCombination[];
  paginatedCombinations: VariantCombination[];
  variantDrafts: Record<string, VariantDraft>;
  safeVariantPage: number;
  totalVariantPages: number;
  selectedVariantCount: number;
  invalidVariantCount: number;
  getVariantError: (key: string) => string;
  onPageChange: (page: number) => void;
  onUpdateVariant: (
    key: string,
    field: keyof VariantDraft,
    value: string | boolean,
  ) => void;
}

function formatColorName(color: string) {
  return color.replace(/\b\w/g, (character) => character.toUpperCase());
}

export default function VariantMatrixSection({
  combinations,
  paginatedCombinations,
  variantDrafts,
  safeVariantPage,
  totalVariantPages,
  selectedVariantCount,
  invalidVariantCount,
  getVariantError,
  onPageChange,
  onUpdateVariant,
}: VariantMatrixSectionProps) {
  return (
    <section className="space-y-6 rounded-2xl border border-[#e8e6e0] bg-white p-5 sm:p-6">
      {/* Section heading */}
      <div>
        <h2 className="text-lg font-semibold text-[#22221f]">Variant Matrix</h2>

        <p className="mt-1 text-sm text-[#77766f]">
          Manage SKU, pricing, shipping weight and inventory for every available
          product combination.
        </p>
      </div>

      {/* Summary */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[#eeede8] bg-[#fafaf8] p-4">
          <p className="text-xs font-medium text-[#85847d]">
            Possible Combinations
          </p>

          <p className="mt-2 text-2xl font-semibold text-[#252520]">
            {combinations.length}
          </p>
        </div>

        <div className="rounded-xl border border-[#eeede8] bg-[#fafaf8] p-4">
          <p className="text-xs font-medium text-[#85847d]">
            Selected Variants
          </p>

          <p className="mt-2 text-2xl font-semibold text-[#252520]">
            {selectedVariantCount}
            <span className="ml-1 text-sm font-normal text-[#85847d]">
              /{MAX_PRODUCT_VARIANTS}
            </span>
          </p>
        </div>

        <div className="rounded-xl border border-[#eeede8] bg-[#fafaf8] p-4">
          <p className="text-xs font-medium text-[#85847d]">Invalid Variants</p>

          <p
            className={`mt-2 text-2xl font-semibold ${
              invalidVariantCount > 0 ? "text-red-600" : "text-[#252520]"
            }`}
          >
            {invalidVariantCount}
          </p>
        </div>
      </div>

      {/* Limit warnings */}
      {combinations.length > MAX_PRODUCT_VARIANTS && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          This product has more possible combinations than the allowed variant
          limit. Only {MAX_PRODUCT_VARIANTS} variants can be selected. Disable
          unwanted combinations before selecting others.
        </p>
      )}

      {selectedVariantCount === 0 && (
        <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          At least one variant must be selected.
        </p>
      )}

      {/* Pagination */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#eeede8] p-4">
        <p className="text-sm text-[#77766f]">
          Showing {(safeVariantPage - 1) * VARIANT_PAGE_SIZE + 1}
          {" – "}
          {Math.min(safeVariantPage * VARIANT_PAGE_SIZE, combinations.length)}
          {" of "}
          {combinations.length} combinations
        </p>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onPageChange(safeVariantPage - 1)}
            disabled={safeVariantPage <= 1}
            className="rounded-lg border border-[#deddd6] px-3 py-2 text-sm font-medium text-[#45443e] transition hover:bg-[#f7f7f4] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Previous
          </button>

          <span className="min-w-20 text-center text-sm text-[#77766f]">
            Page {safeVariantPage} of {totalVariantPages}
          </span>

          <button
            type="button"
            onClick={() => onPageChange(safeVariantPage + 1)}
            disabled={safeVariantPage >= totalVariantPages}
            className="rounded-lg border border-[#deddd6] px-3 py-2 text-sm font-medium text-[#45443e] transition hover:bg-[#f7f7f4] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>

      {/* Variant cards */}
      <div className="space-y-3">
        {paginatedCombinations.map((combination, index) => {
          const variantNumber =
            (safeVariantPage - 1) * VARIANT_PAGE_SIZE + index + 1;

          const variant = variantDrafts[combination.key];

          if (!variant) {
            return null;
          }

          const error = variant.enabled ? getVariantError(combination.key) : "";

          const title =
            [
              combination.color ? formatColorName(combination.color) : "",
              combination.size,
            ]
              .filter(Boolean)
              .join(" / ") || "Default Variant";

          return (
            <div
              key={combination.key}
              className={`space-y-4 rounded-xl border p-4 transition-colors ${
                variant.enabled
                  ? "border-[#e8e6e0] bg-white"
                  : "border-[#eeede8] bg-[#fafaf8]"
              }`}
            >
              {/* Variant heading */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={variant.enabled}
                    disabled={
                      !variant.enabled &&
                      selectedVariantCount >= MAX_PRODUCT_VARIANTS
                    }
                    onChange={(event) =>
                      onUpdateVariant(
                        combination.key,
                        "enabled",
                        event.target.checked,
                      )
                    }
                    aria-label={`Include ${title} variant`}
                    className="h-4 w-4 rounded border-[#c9c8c0] accent-[#252520]"
                  />

                  <div>
                    <h3 className="text-sm font-semibold text-[#292923]">
                      {title}
                    </h3>

                    <p className="mt-0.5 text-xs text-[#85847d]">
                      Variant {variantNumber}
                    </p>
                  </div>
                </div>

                <span
                  className={`rounded-full px-3 py-1 text-xs font-medium ${
                    variant.enabled
                      ? error
                        ? "bg-red-50 text-red-700"
                        : "bg-emerald-50 text-emerald-700"
                      : "bg-[#eeede8] text-[#77766f]"
                  }`}
                >
                  {!variant.enabled
                    ? "Excluded"
                    : error
                      ? "Needs Attention"
                      : "Valid"}
                </span>
              </div>

              {/* Editable fields */}
              {variant.enabled && (
                <>
                  <div className="grid gap-4 border-t border-[#eeede8] pt-4 md:grid-cols-2">
                    <div className="space-y-2">
                      <label
                        htmlFor={`variant-sku-${variantNumber}`}
                        className="block text-sm font-medium text-[#45443e]"
                      >
                        SKU *
                      </label>

                      <input
                        id={`variant-sku-${variantNumber}`}
                        type="text"
                        value={variant.sku}
                        onChange={(event) =>
                          onUpdateVariant(
                            combination.key,
                            "sku",
                            event.target.value.toUpperCase(),
                          )
                        }
                        maxLength={64}
                        className="w-full rounded-lg border border-[#deddd6] bg-white px-3 py-2.5 text-sm text-[#292923] outline-none transition focus:border-[#77766f] focus:ring-2 focus:ring-[#e8e6e0]"
                      />
                    </div>

                    <div className="space-y-2">
                      <label
                        htmlFor={`variant-price-${variantNumber}`}
                        className="block text-sm font-medium text-[#45443e]"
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
                          onUpdateVariant(
                            combination.key,
                            "price",
                            event.target.value,
                          )
                        }
                        placeholder="e.g. 1200"
                        className="w-full rounded-lg border border-[#deddd6] bg-white px-3 py-2.5 text-sm text-[#292923] outline-none transition focus:border-[#77766f] focus:ring-2 focus:ring-[#e8e6e0]"
                      />
                    </div>

                    <div className="space-y-2">
                      <label
                        htmlFor={`variant-price-${variantNumber}`}
                        className="block text-sm font-medium text-[#45443e]"
                      >
                        Cost Price (BDT) *
                      </label>

                      <input
                        id={`variant-price-${variantNumber}`}
                        type="number"
                        min="0"
                        step="0.01"
                        value={variant.costPrice}
                        onChange={(event) =>
                          onUpdateVariant(
                            combination.key,
                            "costPrice",
                            event.target.value,
                          )
                        }
                        placeholder="e.g. 750"
                        className="w-full rounded-lg border border-[#deddd6] bg-white px-3 py-2.5 text-sm text-[#292923] outline-none transition focus:border-[#77766f] focus:ring-2 focus:ring-[#e8e6e0]"
                      />
                    </div>

                    <div className="space-y-2">
                      <label
                        htmlFor={`variant-compare-${variantNumber}`}
                        className="block text-sm font-medium text-[#45443e]"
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
                          onUpdateVariant(
                            combination.key,
                            "compareAtPrice",
                            event.target.value,
                          )
                        }
                        placeholder="Optional"
                        className="w-full rounded-lg border border-[#deddd6] bg-white px-3 py-2.5 text-sm text-[#292923] outline-none transition focus:border-[#77766f] focus:ring-2 focus:ring-[#e8e6e0]"
                      />
                    </div>

                    <div className="space-y-2">
                      <label
                        htmlFor={`variant-weight-${variantNumber}`}
                        className="block text-sm font-medium text-[#45443e]"
                      >
                        Weight (grams) *
                      </label>

                      <input
                        id={`variant-weight-${variantNumber}`}
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength={16}
                        value={variant.weightGrams ?? ""}
                        onChange={(event) =>
                          onUpdateVariant(
                            combination.key,
                            "weightGrams",
                            event.target.value,
                          )
                        }
                        placeholder="e.g. 250"
                        className="w-full rounded-lg border border-[#deddd6] bg-white px-3 py-2.5 text-sm text-[#292923] outline-none transition focus:border-[#77766f] focus:ring-2 focus:ring-[#e8e6e0]"
                      />

                      <p className="text-xs text-[#85847d]">
                        Enter the weight of one product unit in grams.
                      </p>
                    </div>

                    <div className="space-y-2">
                      <label
                        htmlFor={`variant-stock-${variantNumber}`}
                        className="block text-sm font-medium text-[#45443e]"
                      >
                        Stock Quantity *
                      </label>

                      <input
                        id={`variant-stock-${variantNumber}`}
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength={16}
                        value={variant.stock}
                        onFocus={(event) => {
                          if (variant.stock === "0") {
                            event.currentTarget.select();
                          }
                        }}
                        onChange={(event) =>
                          onUpdateVariant(
                            combination.key,
                            "stock",
                            event.target.value,
                          )
                        }
                        placeholder="Enter stock quantity"
                        className="w-full rounded-lg border border-[#deddd6] bg-white px-3 py-2.5 text-sm text-[#292923] outline-none transition focus:border-[#77766f] focus:ring-2 focus:ring-[#e8e6e0]"
                      />
                    </div>
                  </div>

                  {error && (
                    <p role="alert" className="text-sm text-red-600">
                      {error}
                    </p>
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
