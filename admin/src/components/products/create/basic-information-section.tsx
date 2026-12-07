import CustomSelect from "@/components/ui/custom-select";
import type { Category } from "@/types/product-form";

interface BasicInformationSectionProps {
  name: string;
  slug: string;
  description: string;
  category: string;
  audience: string;
  status: string;

  categories: Category[];
  loadingCategories: boolean;
  categoryError: string;

  onNameChange: (value: string) => void;
  onSlugChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  onCategoryChange: (value: string) => void;
  onAudienceChange: (value: string) => void;
  onStatusChange: (value: string) => void;
  onRetryCategories: () => void;
}

export default function BasicInformationSection({
  name,
  slug,
  description,
  category,
  audience,
  status,
  categories,
  loadingCategories,
  categoryError,
  onNameChange,
  onSlugChange,
  onDescriptionChange,
  onCategoryChange,
  onAudienceChange,
  onStatusChange,
  onRetryCategories,
}: BasicInformationSectionProps) {
  return (
    <section className="space-y-6 rounded-2xl border border-[#e5e5e0] bg-white p-5 shadow-sm sm:p-7">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#f1f1ee] text-sm font-semibold text-[#171717]">
          01
        </div>

        <div>
          <h2 className="text-lg font-semibold tracking-tight text-[#171717]">
            Basic Information
          </h2>

          <p className="mt-1 text-sm leading-6 text-[#85857e]">
            Start with the essential details of your product.
          </p>
        </div>
      </div>

      <div className="grid gap-5">
        <div className="grid md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label
              htmlFor="product-name"
              className="block text-sm font-medium text-[#252521]"
            >
              Product Name <span className="text-red-500">*</span>
            </label>

            <input
              id="product-name"
              type="text"
              value={name}
              onChange={(event) => onNameChange(event.target.value)}
              maxLength={160}
              required
              placeholder="Enter product name"
              className="h-12 w-full rounded-xl border border-[#e5e5e0] bg-white px-4 text-sm text-[#171717] outline-none transition-colors placeholder:text-[#aaa9a1] hover:border-[#cfcfc8] focus:border-border-strong"
            />

            <p className="text-xs text-[#85857e]">Maximum 160 characters.</p>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="product-slug"
              className="block text-sm font-medium text-[#252521]"
            >
              Product Slug <span className="text-red-500">*</span>
            </label>

            <input
              id="product-slug"
              type="text"
              value={slug}
              onChange={(event) => onSlugChange(event.target.value)}
              maxLength={180}
              required
              placeholder="product-slug"
              className="h-12 w-full rounded-xl border border-[#e5e5e0] bg-white px-4 text-sm text-[#171717] outline-none transition-colors placeholder:text-[#aaa9a1] hover:border-[#cfcfc8] focus:border-border-strong"
            />

            <p className="text-xs leading-5 text-[#85857e]">
              Automatically generated from the product name. You can edit it
              whenever needed.
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <label
              htmlFor="product-description"
              className="block text-sm font-medium text-[#252521]"
            >
              Description <span className="text-red-500">*</span>
            </label>

            <span className="text-xs tabular-nums text-[#85857e]">
              {description.length}/10000
            </span>
          </div>

          <textarea
            id="product-description"
            value={description}
            onChange={(event) => onDescriptionChange(event.target.value)}
            minLength={1}
            maxLength={10000}
            rows={5}
            required
            placeholder="Describe your product..."
            className="w-full resize-y rounded-xl border border-[#e5e5e0] bg-white px-4 py-3 text-sm leading-6 text-[#171717] outline-none transition-colors placeholder:text-[#aaa9a1] hover:border-[#cfcfc8] focus:border-border-strong"
          />
        </div>

        <div className="grid gap-5 sm:grid-cols-2 md:grid-cols-3">
          <div className="space-y-2">
            <CustomSelect
              label="Category *"
              value={category}
              options={categories.map((item) => ({
                label: item.name,
                value: item._id,
              }))}
              onChange={onCategoryChange}
              placeholder={
                loadingCategories
                  ? "Loading categories..."
                  : "Select a category"
              }
              disabled={loadingCategories || categories.length === 0}
            />

            {categoryError && (
              <div className="space-y-2">
                <p role="alert" className="text-sm leading-5 text-red-600">
                  {categoryError}
                </p>

                <button
                  type="button"
                  onClick={onRetryCategories}
                  disabled={loadingCategories}
                  className="rounded-lg border border-[#e5e5e0] px-3 py-2 text-xs font-medium text-[#252521] transition-colors hover:bg-[#f7f7f5] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {loadingCategories ? "Retrying..." : "Try Again"}
                </button>
              </div>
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
            <CustomSelect
              label="Audience *"
              value={audience}
              options={[
                { label: "Women", value: "women" },
                { label: "Men", value: "men" },
                { label: "Unisex", value: "unisex" },
              ]}
              onChange={onAudienceChange}
              placeholder="Select audience"
            />
          </div>

          <div className="space-y-2">
            <CustomSelect
              label="Product Status *"
              value={status}
              options={[
                { label: "Draft", value: "draft" },
                { label: "Active", value: "active" },
                { label: "Archived", value: "archived" },
              ]}
              onChange={onStatusChange}
              placeholder="Select product status"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
