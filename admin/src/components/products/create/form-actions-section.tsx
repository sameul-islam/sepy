interface FormActionsSectionProps {
  isSubmitting: boolean;
  isImageUploading: boolean;
  loadingCategories: boolean;
  isDraftLoaded: boolean;
  submissionError: string;
  onCancel: () => void;
}

export default function FormActionsSection({
  isSubmitting,
  isImageUploading,
  loadingCategories,
  isDraftLoaded,
  submissionError,
  onCancel,
}: FormActionsSectionProps) {
  const isSubmitDisabled =
    isSubmitting || isImageUploading || loadingCategories || !isDraftLoaded;

  let helperText = "Review your product details before creating it.";

  if (isSubmitting) {
    helperText = "Creating your product. Please wait...";
  } else if (isImageUploading) {
    helperText = "Please wait until the image upload is complete.";
  } else if (!isDraftLoaded) {
    helperText = "Restoring your saved product draft...";
  } else if (loadingCategories) {
    helperText = "Loading available product categories...";
  }

  return (
    <div className="space-y-4">
      {submissionError && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4"
        >
          <span
            aria-hidden="true"
            className="flex size-6 shrink-0 items-center justify-center rounded-full bg-red-100 text-sm font-semibold text-red-700"
          >
            !
          </span>

          <p className="pt-0.5 text-sm leading-6 text-red-700">
            {submissionError}
          </p>
        </div>
      )}

      <div className="flex flex-col-reverse gap-4 border-t border-[#e5e5e0] pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs leading-5 text-[#85857e]">{helperText}</p>

        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting || isImageUploading}
            className="inline-flex h-11 items-center justify-center rounded-xl border border-[#deddd6] bg-white px-5 text-sm font-medium text-[#45443e] transition-colors hover:bg-[#f7f7f4] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={isSubmitDisabled}
            aria-busy={isSubmitting}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#171717] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#383833] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSubmitting && (
              <span
                aria-hidden="true"
                className="size-4 animate-spin rounded-full border-2 border-white/30 border-t-white"
              />
            )}

            {isSubmitting ? "Creating Product..." : "Create Product"}
          </button>
        </div>
      </div>
    </div>
  );
}
