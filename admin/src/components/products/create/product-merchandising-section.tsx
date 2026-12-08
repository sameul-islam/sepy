"use client";

import { useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import { PRODUCT_ACTIVITIES } from "@/constants/product-form";
import type {
  ProductDetailsDraft,
  ProductSeoDraft,
} from "@/types/product-form";

interface ProductMerchandisingSectionProps {
  highlights: string[];
  setHighlights: Dispatch<SetStateAction<string[]>>;

  details: ProductDetailsDraft;
  setDetails: Dispatch<SetStateAction<ProductDetailsDraft>>;

  seo: ProductSeoDraft;
  setSeo: Dispatch<SetStateAction<ProductSeoDraft>>;

  isFeatured: boolean;
  setIsFeatured: Dispatch<SetStateAction<boolean>>;

  featuredOrder: string;
  setFeaturedOrder: Dispatch<SetStateAction<string>>;
}

const inputClassName =
  "w-full rounded-lg border border-[#deddd6] bg-white px-3.5 py-3 text-sm text-[#292923] outline-none transition placeholder:text-[#aaa9a1] focus:border-[#77766f] focus:ring-2 focus:ring-[#e8e6e0]";

const labelClassName = "block text-sm font-medium text-[#45443e]";

export default function ProductMerchandisingSection({
  highlights,
  setHighlights,
  details,
  setDetails,
  seo,
  setSeo,
  isFeatured,
  setIsFeatured,
  featuredOrder,
  setFeaturedOrder,
}: ProductMerchandisingSectionProps) {
  const [newHighlight, setNewHighlight] = useState("");
  const [newCareInstruction, setNewCareInstruction] = useState("");

  function addHighlight() {
    const value = newHighlight.trim();

    if (!value || highlights.length >= 8) return;

    setHighlights((current) => [...current, value]);
    setNewHighlight("");
  }

  function removeHighlight(index: number) {
    setHighlights((current) =>
      current.filter((_, itemIndex) => itemIndex !== index),
    );
  }

  function addCareInstruction() {
    const value = newCareInstruction.trim();

    if (!value || details.careInstructions.length >= 12) return;

    setDetails((current) => ({
      ...current,
      careInstructions: [...current.careInstructions, value],
    }));

    setNewCareInstruction("");
  }

  function removeCareInstruction(index: number) {
    setDetails((current) => ({
      ...current,
      careInstructions: current.careInstructions.filter(
        (_, itemIndex) => itemIndex !== index,
      ),
    }));
  }

  function toggleActivity(activity: (typeof PRODUCT_ACTIVITIES)[number]) {
    setDetails((current) => ({
      ...current,
      activity: current.activity.includes(activity)
        ? current.activity.filter((item) => item !== activity)
        : [...current.activity, activity],
    }));
  }

  return (
    <section className="space-y-7 rounded-2xl border border-[#e5e5e0] bg-white p-5 shadow-sm sm:p-7">
      {/* Section heading */}
      <div>
        <h2 className="text-lg font-semibold tracking-tight text-[#171717]">
          Merchandising & SEO
        </h2>

        <p className="mt-1 max-w-2xl text-sm leading-6 text-[#85857e]">
          Add product highlights, specifications and search information to make
          your product listing more informative and discoverable. All fields in
          this section are optional.
        </p>
      </div>

      {/* Product highlights */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#292923]">
              Product Highlights
            </h3>

            <p className="mt-1 text-xs text-[#85857e]">
              Short selling points that communicate the product&apos;s key
              benefits.
            </p>
          </div>

          <span className="shrink-0 text-xs tabular-nums text-[#85857e]">
            {highlights.length}/8
          </span>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={newHighlight}
            onChange={(event) => setNewHighlight(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                addHighlight();
              }
            }}
            maxLength={180}
            disabled={highlights.length >= 8}
            placeholder="e.g. Moisture-wicking performance fabric"
            aria-label="New product highlight"
            className={inputClassName}
          />

          <button
            type="button"
            onClick={addHighlight}
            disabled={!newHighlight.trim() || highlights.length >= 8}
            className="shrink-0 rounded-lg bg-[#252520] px-5 py-3 text-sm font-medium text-white transition hover:bg-[#3b3b35] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Add Highlight
          </button>
        </div>

        {highlights.length > 0 && (
          <ul className="grid gap-2 sm:grid-cols-2">
            {highlights.map((highlight, index) => (
              <li
                key={`${index}-${highlight}`}
                className="flex min-w-0 items-center justify-between gap-3 rounded-lg border border-[#eeede8] bg-[#fafaf8] px-3.5 py-3"
              >
                <span className="min-w-0 wrap-break-word text-sm text-[#45443e]">
                  {highlight}
                </span>

                <button
                  type="button"
                  onClick={() => removeHighlight(index)}
                  aria-label={`Remove highlight: ${highlight}`}
                  className="shrink-0 rounded-md px-2 py-1 text-xs font-medium text-[#85857e] transition hover:bg-red-50 hover:text-red-600"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}

        {highlights.length >= 8 && (
          <p className="text-xs text-amber-700">
            You have reached the maximum of 8 highlights.
          </p>
        )}
      </div>

      <div className="border-t border-[#eeede8]" />

      {/* Product specifications */}
      <div className="space-y-5">
        <div>
          <h3 className="text-sm font-semibold text-[#292923]">
            Product Specifications
          </h3>

          <p className="mt-1 text-xs text-[#85857e]">
            Provide material and fit information to help customers understand
            the product.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <label htmlFor="product-material" className={labelClassName}>
              Material
            </label>

            <input
              id="product-material"
              type="text"
              value={details.material}
              onChange={(event) =>
                setDetails((current) => ({
                  ...current,
                  material: event.target.value,
                }))
              }
              maxLength={160}
              placeholder="e.g. 88% Polyester, 12% Elastane"
              className={inputClassName}
            />

            <p className="text-right text-xs tabular-nums text-[#85857e]">
              {details.material.length}/160
            </p>
          </div>

          <div className="space-y-2">
            <label htmlFor="product-fit" className={labelClassName}>
              Fit
            </label>

            <input
              id="product-fit"
              type="text"
              value={details.fit}
              onChange={(event) =>
                setDetails((current) => ({
                  ...current,
                  fit: event.target.value,
                }))
              }
              maxLength={120}
              placeholder="e.g. Regular Fit"
              className={inputClassName}
            />

            <p className="text-right text-xs tabular-nums text-[#85857e]">
              {details.fit.length}/120
            </p>
          </div>
        </div>
      </div>

      <div className="border-t border-[#eeede8]" />

      {/* Care instructions */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#292923]">
              Care Instructions
            </h3>

            <p className="mt-1 text-xs text-[#85857e]">
              Add simple washing and maintenance instructions.
            </p>
          </div>

          <span className="shrink-0 text-xs tabular-nums text-[#85857e]">
            {details.careInstructions.length}/12
          </span>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={newCareInstruction}
            onChange={(event) => setNewCareInstruction(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                addCareInstruction();
              }
            }}
            maxLength={240}
            disabled={details.careInstructions.length >= 12}
            placeholder="e.g. Machine wash cold"
            aria-label="New care instruction"
            className={inputClassName}
          />

          <button
            type="button"
            onClick={addCareInstruction}
            disabled={
              !newCareInstruction.trim() ||
              details.careInstructions.length >= 12
            }
            className="shrink-0 rounded-lg border border-[#deddd6] px-5 py-3 text-sm font-medium text-[#45443e] transition hover:bg-[#f7f7f5] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Add Instruction
          </button>
        </div>

        {details.careInstructions.length > 0 && (
          <ul className="space-y-2">
            {details.careInstructions.map((instruction, index) => (
              <li
                key={`${index}-${instruction}`}
                className="flex items-center justify-between gap-3 rounded-lg border border-[#eeede8] px-3.5 py-3"
              >
                <span className="min-w-0 wrap-break-word text-sm text-[#45443e]">
                  {instruction}
                </span>

                <button
                  type="button"
                  onClick={() => removeCareInstruction(index)}
                  aria-label={`Remove care instruction: ${instruction}`}
                  className="shrink-0 rounded-md px-2 py-1 text-xs font-medium text-[#85857e] transition hover:bg-red-50 hover:text-red-600"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="border-t border-[#eeede8]" />

      {/* Activity */}
      <div className="space-y-3">
        <div>
          <h3 className="text-sm font-semibold text-[#292923]">
            Suitable Activities
          </h3>

          <p className="mt-1 text-xs text-[#85857e]">
            Select the activities this product is designed for. You can select
            more than one.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {PRODUCT_ACTIVITIES.map((activity) => {
            const selected = details.activity.includes(activity);

            return (
              <button
                key={activity}
                type="button"
                aria-pressed={selected}
                onClick={() => toggleActivity(activity)}
                className={`rounded-full border px-4 py-2.5 text-sm font-medium transition ${
                  selected
                    ? "border-[#252520] bg-[#252520] text-white"
                    : "border-[#deddd6] bg-white text-[#55554e] hover:border-[#aaa99f] hover:bg-[#fafaf8]"
                }`}
              >
                {activity}
              </button>
            );
          })}
        </div>
      </div>

      <div className="border-t border-[#eeede8]" />

      {/* Featured product */}
      <div className="space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-[#292923]">
            Featured Product
          </h3>

          <p className="mt-1 text-xs text-[#85857e]">
            Choose whether this product should be eligible for featured product
            placements.
          </p>
        </div>

        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#eeede8] bg-[#fafaf8] p-4">
          <input
            type="checkbox"
            checked={isFeatured}
            onChange={(event) => setIsFeatured(event.target.checked)}
            className="mt-0.5 size-4 shrink-0 accent-[#252520]"
          />

          <span>
            <span className="block text-sm font-medium text-[#292923]">
              Mark as featured
            </span>

            <span className="mt-1 block text-xs leading-5 text-[#85857e]">
              Featured products can be prioritized in supported storefront
              placements.
            </span>
          </span>
        </label>

        <div className="max-w-xs space-y-2">
          <label htmlFor="featured-order" className={labelClassName}>
            Featured Order
          </label>

          <input
            id="featured-order"
            type="number"
            min="0"
            max={Number.MAX_SAFE_INTEGER}
            step="1"
            value={featuredOrder}
            onChange={(event) => setFeaturedOrder(event.target.value)}
            disabled={!isFeatured}
            className={`${inputClassName} disabled:cursor-not-allowed disabled:bg-[#f7f7f5] disabled:text-[#aaa9a1]`}
          />

          <p className="text-xs leading-5 text-[#85857e]">
            Lower numbers represent higher priority. The default order is 0.
          </p>
        </div>
      </div>

      <div className="border-t border-[#eeede8]" />

      {/* SEO */}
      <div className="space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-[#292923]">
            Search Engine Optimization
          </h3>

          <p className="mt-1 text-xs text-[#85857e]">
            Optional metadata used by search engines when presenting this
            product in search results.
          </p>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="product-seo-title" className={labelClassName}>
              SEO Title
            </label>

            <span className="text-xs tabular-nums text-[#85857e]">
              {seo.title.length}/70
            </span>
          </div>

          <input
            id="product-seo-title"
            type="text"
            value={seo.title}
            onChange={(event) =>
              setSeo((current) => ({
                ...current,
                title: event.target.value,
              }))
            }
            maxLength={70}
            placeholder="Enter a search-friendly title"
            className={inputClassName}
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="product-seo-description" className={labelClassName}>
              SEO Description
            </label>

            <span className="text-xs tabular-nums text-[#85857e]">
              {seo.description.length}/170
            </span>
          </div>

          <textarea
            id="product-seo-description"
            value={seo.description}
            onChange={(event) =>
              setSeo((current) => ({
                ...current,
                description: event.target.value,
              }))
            }
            maxLength={170}
            rows={3}
            placeholder="Write a concise description for search results"
            className={`${inputClassName} resize-y leading-6`}
          />
        </div>
      </div>
    </section>
  );
}
