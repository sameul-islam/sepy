"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { MdOutlineKeyboardDoubleArrowLeft } from "react-icons/md";

import type { AdminProduct } from "@/types/product-edit";
import type { Category } from "@/types/product-form";

import EditProductForm from "@/components/products/edit/edit-product-form";

import {
  isProductDetailsResponse,
  mapProductToEditableForm,
} from "@/lib/product-edit-utils";
import { isCategoryResponse } from "@/lib/product-form-utils";

interface PageData {
  product: AdminProduct;
  categories: Category[];
}

export default function EditProductPage() {
  const params = useParams<{ id: string }>();
  const productId = params.id;

  const router = useRouter();

  const cancelHandlerRef = useRef<(() => Promise<boolean>) | null>(null);

  const navigationLockRef = useRef(false);

  const [isCancelling, setIsCancelling] = useState(false);

  const registerCancelHandler = useCallback(
    (handler: () => Promise<boolean>) => {
      cancelHandlerRef.current = handler;
    },
    [],
  );

  const handleCancelNavigation = useCallback(async () => {
    if (navigationLockRef.current) return;

    const cleanupHandler = cancelHandlerRef.current;

    if (!cleanupHandler) return;

    navigationLockRef.current = true;
    setIsCancelling(true);

    try {
      const canLeave = await cleanupHandler();

      if (canLeave) {
        router.push("/products");
      }
    } catch (error) {
      console.error("Product edit cancellation failed:", error);
    } finally {
      navigationLockRef.current = false;
      setIsCancelling(false);
    }
  }, [router]);

  const [pageData, setPageData] = useState<PageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const isValidProductId =
    Boolean(productId) && /^[a-f\d]{24}$/i.test(productId);

  useEffect(() => {
    if (!isValidProductId) {
      return;
    }

    const controller = new AbortController();

    async function loadPageData() {
      try {
        setLoading(true);
        setError("");

        const [productResponse, categoryResponse] = await Promise.all([
          fetch(`/api/products/${productId}`, {
            method: "GET",
            credentials: "same-origin",
            cache: "no-store",
            signal: controller.signal,
          }),
          fetch("/api/categories", {
            method: "GET",
            credentials: "same-origin",
            cache: "no-store",
            signal: controller.signal,
          }),
        ]);

        if (productResponse.status === 401 || categoryResponse.status === 401) {
          window.location.replace(
            `/session/refresh?returnTo=${encodeURIComponent(
              `/products/${productId}`,
            )}`,
          );
          return;
        }

        let productResult: unknown;
        let categoryResult: unknown;

        try {
          [productResult, categoryResult] = await Promise.all([
            productResponse.json(),
            categoryResponse.json(),
          ]);
        } catch {
          throw new Error("The server returned an invalid response.");
        }

        if (!productResponse.ok || !isProductDetailsResponse(productResult)) {
          const message =
            typeof productResult === "object" &&
            productResult !== null &&
            "message" in productResult &&
            typeof productResult.message === "string"
              ? productResult.message
              : "Unable to load product information.";

          throw new Error(message);
        }

        if (!categoryResponse.ok || !isCategoryResponse(categoryResult)) {
          const message =
            typeof categoryResult === "object" &&
            categoryResult !== null &&
            "message" in categoryResult &&
            typeof categoryResult.message === "string"
              ? categoryResult.message
              : "Unable to load product categories.";

          throw new Error(message);
        }

        const product = productResult.data;
        const categories = [...categoryResult.data.categories];

        // Keep the current category visible even if it has since become inactive.
        if (!categories.some((item) => item._id === product.category._id)) {
          categories.push(product.category);
        }

        if (!controller.signal.aborted) {
          setPageData({ product, categories });

          // Confirm that the product can be mapped into the editable form.
          // This also detects duplicate color-size combinations.
          mapProductToEditableForm(product);
        }
      } catch (err) {
        if (controller.signal.aborted) return;

        setError(
          err instanceof Error
            ? err.message
            : "Something went wrong while loading the product.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadPageData();

    return () => controller.abort();
  }, [productId, isValidProductId]);

  if (loading && isValidProductId) {
    return (
      <div className="mx-auto w-full max-w-7xl space-y-5 px-4 py-8 sm:px-6 lg:px-8">
        <div className="h-5 w-36 animate-pulse rounded bg-[#eeede8]" />
        <div className="h-10 w-64 animate-pulse rounded bg-[#eeede8]" />
        <div className="h-64 animate-pulse rounded-2xl bg-[#f7f7f5]" />
        <div className="h-48 animate-pulse rounded-2xl bg-[#f7f7f5]" />
      </div>
    );
  }

  if (!isValidProductId || error || !pageData) {
    return (
      <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => void handleCancelNavigation()}
          disabled={isCancelling}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#77776f] transition-colors hover:text-[#171717] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <MdOutlineKeyboardDoubleArrowLeft size={22} />
          {isCancelling ? "Cleaning uploaded images..." : "Back to Products"}
        </button>

        <div
          role="alert"
          className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-5"
        >
          <h1 className="text-base font-semibold text-red-800">
            Unable to load product
          </h1>
          <p className="mt-2 text-sm leading-6 text-red-700">
            {!isValidProductId
              ? "Invalid product ID."
              : error || "The requested product could not be found."}
          </p>

          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 rounded-lg border border-red-200 bg-white px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  const { product } = pageData;

  const activeVariantCount = product.variants.filter(
    (variant) => variant.isActive,
  ).length;

  const inactiveVariantCount = product.variants.length - activeVariantCount;

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <header className="space-y-4">
        <button
          type="button"
          onClick={() => void handleCancelNavigation()}
          disabled={isCancelling}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#77776f] transition-colors hover:text-[#171717] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <MdOutlineKeyboardDoubleArrowLeft size={22} />
          {isCancelling ? "Cleaning uploaded images..." : "Back to Products"}
        </button>

        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[#171717] sm:text-4xl">
            Edit Product
          </h1>
          <p className="mt-2 text-sm leading-6 text-[#77766f]">
            Update product information, gallery, variations and inventory.
          </p>
        </div>
      </header>

      <section className="rounded-2xl border border-[#e5e5e0] bg-white p-5 shadow-sm sm:p-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wide text-[#85857e]">
              Product
            </p>
            <h2 className="mt-2 wrap-break-word text-xl font-semibold text-[#171717]">
              {product.name}
            </h2>
            <p className="mt-1 break-all text-sm text-[#85857e]">
              {product._id}
            </p>
          </div>

          <span className="w-fit rounded-full bg-[#f1f1ee] px-3 py-1.5 text-xs font-semibold capitalize text-[#45443e]">
            {product.status}
          </span>
        </div>

        <div className="mt-6 grid gap-4 border-t border-[#eeede8] pt-5 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-xs text-[#85857e]">Category</p>
            <p className="mt-1 text-sm font-medium text-[#292923]">
              {product.category.name}
              {!product.category.isActive && " (Inactive)"}
            </p>
          </div>

          <div>
            <p className="text-xs text-[#85857e]">Audience</p>
            <p className="mt-1 text-sm font-medium capitalize text-[#292923]">
              {product.audience}
            </p>
          </div>

          <div>
            <p className="text-xs text-[#85857e]">Product Images</p>
            <p className="mt-1 text-sm font-medium text-[#292923]">
              {product.images.length}
            </p>
          </div>

          <div>
            <p className="text-xs text-[#85857e]">Variants</p>
            <p className="mt-1 text-sm font-medium text-[#292923]">
              {product.variants.length} total
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-[#f7f7f5] p-4">
            <p className="text-xs text-[#77766f]">Active variants</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-[#171717]">
              {activeVariantCount}
            </p>
          </div>

          <div className="rounded-xl bg-[#f7f7f5] p-4">
            <p className="text-xs text-[#77766f]">Inactive variants</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-[#171717]">
              {inactiveVariantCount}
            </p>
          </div>
        </div>
      </section>

      <EditProductForm
        product={product}
        categories={pageData.categories}
        onRegisterCancelHandler={registerCancelHandler}
        onCancel={() => void handleCancelNavigation()}
        isCancelling={isCancelling}
      />
    </div>
  );
}
