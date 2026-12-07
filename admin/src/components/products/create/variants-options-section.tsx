interface VariantsOptionsSectionProps {
  colors: string[];
  newColor: string;
  colorError: string;

  sizes: string[];
  newSize: string;
  sizeError: string;

  onNewColorChange: (value: string) => void;
  onAddColor: () => void;
  onRemoveColor: (color: string) => void;

  onNewSizeChange: (value: string) => void;
  onAddSize: () => void;
  onRemoveSize: (size: string) => void;
}

export default function VariantsOptionsSection({
  colors,
  newColor,
  colorError,
  sizes,
  newSize,
  sizeError,
  onNewColorChange,
  onAddColor,
  onRemoveColor,
  onNewSizeChange,
  onAddSize,
  onRemoveSize,
}: VariantsOptionsSectionProps) {
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {/* Colors */}
      <section className="space-y-5 rounded-2xl border border-[#e5e5e0] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#f3edf8] text-sm font-semibold text-[#75518c]">
            C
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-[#171717]">
                Product Colors
              </h2>

              <span className="rounded-full bg-[#f3edf8] px-2.5 py-1 text-xs font-medium text-[#75518c]">
                {colors.length} added
              </span>
            </div>

            <p className="mt-1 text-sm leading-5 text-[#85857e]">
              Add the available colors for this product.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={newColor}
            onChange={(event) => onNewColorChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                onAddColor();
              }
            }}
            maxLength={60}
            placeholder="e.g. Navy Blue"
            aria-label="New product color"
            aria-invalid={Boolean(colorError)}
            className="h-12 min-w-0 flex-1 rounded-xl border border-[#e5e5e0] bg-white px-4 text-sm text-[#171717] outline-none transition-colors placeholder:text-[#aaa9a1] hover:border-[#cfcfc8] focus:border-[#171717] focus:ring-2 focus:ring-[#171717]/5"
          />

          <button
            type="button"
            onClick={onAddColor}
            className="h-12 shrink-0 rounded-xl bg-[#171717] px-5 text-sm font-medium text-white transition-colors hover:bg-[#383833]"
          >
            + Add Color
          </button>
        </div>

        {colorError && (
          <p role="alert" className="text-sm leading-5 text-red-600">
            {colorError}
          </p>
        )}

        {colors.length > 0 ? (
          <div className="space-y-3">
            <p className="text-xs font-medium uppercase tracking-wide text-[#85857e]">
              Available colors
            </p>

            <div className="flex flex-wrap gap-2">
              {colors.map((color) => (
                <div
                  key={color}
                  className="flex items-center gap-2 rounded-xl border border-[#e5e5e0] bg-[#f7f7f5] py-2 pl-3 pr-2"
                >
                  <span className="text-sm font-medium capitalize text-[#252521]">
                    {color}
                  </span>

                  <button
                    type="button"
                    onClick={() => onRemoveColor(color)}
                    aria-label={`Remove ${color}`}
                    className="flex h-6 w-6 items-center justify-center rounded-lg text-[#85857e] transition-colors hover:bg-red-50 hover:text-red-600"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-[#e5e5e0] bg-[#fafaf9] px-4 py-5 text-center">
            <p className="text-sm font-medium text-[#5f5f5a]">
              No colors added yet
            </p>

            <p className="mt-1 text-xs leading-5 text-[#85857e]">
              Color variations are optional. Leave this empty if your product
              has no color options.
            </p>
          </div>
        )}
      </section>

      {/* Sizes */}
      <section className="space-y-5 rounded-2xl border border-[#e5e5e0] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#edf3f8] text-sm font-semibold text-[#426c91]">
            S
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-[#171717]">
                Product Sizes
              </h2>

              <span className="rounded-full bg-[#edf3f8] px-2.5 py-1 text-xs font-medium text-[#426c91]">
                {sizes.length} added
              </span>
            </div>

            <p className="mt-1 text-sm leading-5 text-[#85857e]">
              Define the available sizes for this product.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={newSize}
            onChange={(event) => onNewSizeChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                onAddSize();
              }
            }}
            maxLength={40}
            placeholder="e.g. M, XL, 42, ONE SIZE"
            aria-label="New product size"
            aria-invalid={Boolean(sizeError)}
            className="h-12 min-w-0 flex-1 rounded-xl border border-[#e5e5e0] bg-white px-4 text-sm text-[#171717] outline-none transition-colors placeholder:text-[#aaa9a1] hover:border-[#cfcfc8] focus:border-[#171717] focus:ring-2 focus:ring-[#171717]/5"
          />

          <button
            type="button"
            onClick={onAddSize}
            className="h-12 shrink-0 rounded-xl bg-[#171717] px-5 text-sm font-medium text-white transition-colors hover:bg-[#383833]"
          >
            + Add Size
          </button>
        </div>

        {sizeError && (
          <p role="alert" className="text-sm leading-5 text-red-600">
            {sizeError}
          </p>
        )}

        {sizes.length > 0 ? (
          <div className="space-y-3">
            <p className="text-xs font-medium uppercase tracking-wide text-[#85857e]">
              Available sizes
            </p>

            <div className="flex flex-wrap gap-2">
              {sizes.map((size) => (
                <div
                  key={size}
                  className="flex items-center gap-2 rounded-xl border border-[#e5e5e0] bg-[#f7f7f5] py-2 pl-3 pr-2"
                >
                  <span className="text-sm font-medium text-[#252521]">
                    {size}
                  </span>

                  <button
                    type="button"
                    onClick={() => onRemoveSize(size)}
                    aria-label={`Remove ${size}`}
                    className="flex h-6 w-6 items-center justify-center rounded-lg text-[#85857e] transition-colors hover:bg-red-50 hover:text-red-600"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-[#e5e5e0] bg-[#fafaf9] px-4 py-5 text-center">
            <p className="text-sm font-medium text-[#5f5f5a]">
              No sizes added yet
            </p>

            <p className="mt-1 text-xs leading-5 text-[#85857e]">
              Size variations are optional. Leave this empty if your product
              does not have size options.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
