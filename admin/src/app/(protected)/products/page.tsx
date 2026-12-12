"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  LuSearch,
  LuPackage,
  LuChevronLeft,
  LuChevronRight,
  LuArrowUpDown,
  LuRefreshCw,
  LuPlus,
  LuTrash2,
  LuPencil,
} from "react-icons/lu";

import CustomSelect from "@/components/ui/custom-select";

type ProductStatus = "draft" | "active" | "archived";

type ProductInventory = "low-stock" | "out-of-stock";

type Product = {
  _id: string;
  name: string;
  slug: string;
  audience: "women" | "men" | "unisex";
  images: {
    url: string;
    alt: string;
  }[];
  category: {
    _id: string;
    name: string;
    slug: string;
    isActive?: boolean;
  } | null;
  variants: {
    _id: string;
    sku: string;
    price: number;
    stock: number;
    isActive: boolean;
  }[];
  status: ProductStatus;
  createdAt: string;
  updatedAt: string;
};

type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

type ProductResponse = {
  success: boolean;
  message: string;
  data: {
    products: Product[];
    pagination: Pagination;
  };
};

const statusOptions = [
  { label: "All statuses", value: "" },
  { label: "Draft", value: "draft" },
  { label: "Active", value: "active" },
  { label: "Archived", value: "archived" },
];

const inventoryOptions = [
  { label: "All inventory", value: "" },
  { label: "Low stock (1-5 units)", value: "low-stock" },
  { label: "Out of stock (0 units)", value: "out-of-stock" },
];

const sortOptions = [
  { label: "Newest first", value: "newest" },
  { label: "Oldest first", value: "oldest" },
  { label: "Name: A to Z", value: "name-asc" },
  { label: "Name: Z to A", value: "name-desc" },
  { label: "Recently updated", value: "recently-updated" },
];

const initialPagination: Pagination = {
  page: 1,
  limit: 12,
  total: 0,
  totalPages: 0,
  hasNextPage: false,
  hasPreviousPage: false,
};

export default function ProductsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const requestedStatus = searchParams.get("status");

  const status: ProductStatus | "" =
    requestedStatus === "draft" ||
    requestedStatus === "active" ||
    requestedStatus === "archived"
      ? requestedStatus
      : "";

  const requestedInventory = searchParams.get("inventory");

  const inventory: ProductInventory | "" =
    requestedInventory === "low-stock" || requestedInventory === "out-of-stock"
      ? requestedInventory
      : "";

  const [products, setProducts] = useState<Product[]>([]);
  const [pagination, setPagination] = useState<Pagination>(initialPagination);

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteNotice, setDeleteNotice] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const queryString = new URLSearchParams({
    page: String(page),
    limit: "12",
    sort,
    ...(search ? { search } : {}),
    ...(status ? { status } : {}),
    ...(inventory ? { inventory } : {}),
  }).toString();

  useEffect(() => {
    let cancelled = false;

    async function fetchProducts() {
      try {
        setError("");

        const response = await fetch(`/api/products?${queryString}`, {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
          headers: {
            Accept: "application/json",
          },
        });

        if (response.status === 401) {
          const returnTo = `/products?${queryString}`;

          window.location.replace(
            `/session/refresh?returnTo=${encodeURIComponent(returnTo)}`,
          );

          return;
        }

        const result = (await response.json()) as ProductResponse;

        if (!response.ok || !result.success) {
          throw new Error(result.message || "Unable to retrieve products.");
        }

        if (cancelled) return;

        setProducts(result.data.products);
        setPagination(result.data.pagination);
      } catch (error) {
        if (cancelled) return;

        setError(
          error instanceof Error ? error.message : "Something went wrong.",
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void fetchProducts();

    return () => {
      cancelled = true;
    };
  }, [queryString, refreshKey]);

  function handleSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setPage(1);
    setSearch(searchInput.trim());
  }

  function handleStatusChange(value: string) {
    const params = new URLSearchParams(searchParams.toString());

    if (value) {
      params.set("status", value);
    } else {
      params.delete("status");
    }

    router.replace(`/products?${params.toString()}`, {
      scroll: false,
    });

    setPage(1);
  }

  function handleInventoryChange(value: string) {
    const params = new URLSearchParams(searchParams.toString());

    if (value) {
      params.set("inventory", value);
    } else {
      params.delete("inventory");
    }

    router.replace(`/products?${params.toString()}`, {
      scroll: false,
    });

    setPage(1);
  }

  function handleSortChange(value: string) {
    setSort(value);
    setPage(1);
  }

  function formatPrice(price: number) {
    return new Intl.NumberFormat("en-BD", {
      style: "currency",
      currency: "BDT",
      maximumFractionDigits: 0,
    }).format(price);
  }

  function getProductPrice(product: Product) {
    const activePrices = product.variants
      .filter((variant) => variant.isActive)
      .map((variant) => variant.price);

    if (activePrices.length === 0) return null;

    return Math.min(...activePrices);
  }

  function getTotalStock(product: Product) {
    return product.variants
      .filter((variant) => variant.isActive)
      .reduce((total, variant) => total + variant.stock, 0);
  }

  async function handleDeleteProduct(product: Product) {
    const confirmed = window.confirm(
      `Are you sure you want to permanently delete "${product.name}"?\n\nThis will also delete all its variants. This action cannot be undone.`,
    );

    if (!confirmed) return;

    setDeletingId(product._id);
    setDeleteError("");
    setDeleteNotice("");

    try {
      const response = await fetch(`/api/products/${product._id}`, {
        method: "DELETE",
        credentials: "same-origin",
        cache: "no-store",
        headers: {
          Accept: "application/json",
        },
      });

      if (response.status === 401) {
        const returnTo = `/products?${queryString}`;

        window.location.replace(
          `/session/refresh?returnTo=${encodeURIComponent(returnTo)}`,
        );

        return;
      }

      const result = (await response.json()) as {
        success: boolean;
        message: string;
        data?: {
          deleted: boolean;
          imageCleanup?: {
            deleted: number;
            alreadyDeleted: number;
            failed: Array<{
              publicId: string;
              message: string;
            }>;
          };
        };
      };

      if (!response.ok || !result.success || !result.data?.deleted) {
        throw new Error(result.message || "Unable to delete product.");
      }

      const failedImages = result.data.imageCleanup?.failed ?? [];

      if (failedImages.length > 0) {
        setDeleteNotice(
          `Product deleted successfully, but ${failedImages.length} image(s) could not be removed from Cloudinary. Cleanup is still required.`,
        );
      } else {
        setDeleteNotice("Product deleted successfully.");
      }

      setRefreshKey((current) => current + 1);
    } catch (error) {
      setDeleteError(
        error instanceof Error
          ? error.message
          : "Something went wrong while deleting the product.",
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-8">
      {/* Page heading */}
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#85857e]">
            Catalogue management
          </p>

          <h2 className="mt-3 text-3xl font-bold tracking-tighter sm:text-4xl">
            Products
          </h2>

          <p className="mt-3 max-w-xl text-sm font-medium leading-6 text-[#77776f]">
            Manage your product catalogue, availability and product details.
          </p>
        </div>

        <Link
          href="/products/new"
          className="inline-flex h-11 items-center justify-center gap-2 bg-[#171717] rounded-xl px-5 text-xs font-bold text-white transition-colors hover:bg-[#363636]"
        >
          <LuPlus size={16} />
          Add new product
        </Link>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="border border-[#e5e5e0] p-4 sm:p-5 bg-white rounded-xl">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#85857e]">
            Total products
          </p>

          <p className="mt-3 text-2xl font-bold tabular-nums">
            {loading ? "—" : pagination.total}
          </p>
        </div>

        <div className="border border-[#e5e5e0] p-4 sm:p-5 bg-white rounded-xl">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#85857e]">
            Current page
          </p>

          <p className="mt-3 text-2xl font-bold tabular-nums">
            {loading
              ? "—"
              : `${pagination.page} / ${Math.max(1, pagination.totalPages)}`}
          </p>
        </div>

        <div className="col-span-2 border border-[#e5e5e0] p-4 sm:col-span-1 sm:p-5 bg-white rounded-xl">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#85857e]">
            Showing
          </p>

          <p className="mt-3 text-2xl font-bold tabular-nums">
            {loading ? "—" : products.length}
          </p>
        </div>
      </div>

      {/* Search and filters */}
      <div className="space-y-4 border border-border py-8 px-3 rounded-2xl shadow">
        <form
          onSubmit={handleSearch}
          className="flex flex-col gap-3 sm:flex-row max-w-3xl mx-auto pb-8"
        >
          <div className="relative flex-1">
            <LuSearch
              aria-hidden="true"
              className="absolute left-4 top-1/2 -translate-y-1/2 text-[#85857e]"
              size={17}
            />

            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search name, slug or SKU..."
              maxLength={80}
              className="h-12 w-full border border-[#e5e5e0] bg-white pl-11 pr-4 rounded-xl text-sm font-medium outline-none transition-colors placeholder:text-[#a0a09a] focus:border-border-strong"
            />
          </div>

          <button
            type="submit"
            className="h-12 bg-[#171717] px-7 text-xs font-bold text-white transition-colors hover:bg-[#363636] rounded-xl cursor-pointer"
          >
            Search
          </button>
        </form>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <CustomSelect
            label="Product status"
            value={status}
            options={statusOptions}
            onChange={handleStatusChange}
          />

          <CustomSelect
            label="Inventory status"
            value={inventory}
            options={inventoryOptions}
            onChange={handleInventoryChange}
          />

          <CustomSelect
            label="Sort products"
            value={sort}
            options={sortOptions}
            onChange={handleSortChange}
          />
        </div>
      </div>

      {/* Error state */}
      {error && (
        <div
          role="alert"
          className="flex flex-col gap-4 border border-red-200 bg-red-50 p-5 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="text-sm font-semibold text-red-700">{error}</p>

          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex h-10 w-fit items-center gap-2 border border-red-200 px-4 text-xs font-bold text-red-700 hover:bg-red-100"
          >
            <LuRefreshCw size={14} />
            Retry
          </button>
        </div>
      )}

      {/* Product list */}
      <div className="border border-[#e5e5e0] bg-white rounded-2xl">
        <div className="flex items-center justify-between border-b border-[#e5e5e0] px-4 py-4 sm:px-5">
          <div>
            <h3 className="text-sm font-bold">Product catalogue</h3>
            <p className="mt-1 text-[11px] font-medium text-[#85857e]">
              Your products and their current status
            </p>
          </div>

          <LuArrowUpDown
            aria-hidden="true"
            className="text-[#85857e]"
            size={17}
          />
        </div>

        {deleteNotice && (
          <div
            role="status"
            className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-800 sm:px-5"
          >
            {deleteNotice}
          </div>
        )}

        {deleteError && (
          <div
            role="alert"
            className="border-b border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700 sm:px-5"
          >
            {deleteError}
          </div>
        )}

        {loading ? (
          <div className="flex min-h-64 flex-col items-center justify-center gap-3">
            <div className="size-6 animate-spin rounded-full border-2 border-[#e5e5e0] border-t-[#171717]" />

            <p className="text-xs font-semibold text-[#85857e]">
              Loading products...
            </p>
          </div>
        ) : error ? (
          <div className="flex min-h-48 flex-col items-center justify-center gap-3 px-5 text-center">
            <LuPackage size={25} className="text-[#a0a09a]" />

            <p className="text-sm font-bold">Products unavailable</p>

            <p className="text-xs font-medium text-[#85857e]">
              Please resolve the error above and try again.
            </p>
          </div>
        ) : products.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-5 text-center">
            <LuPackage size={30} className="text-[#a0a09a]" />

            <h3 className="mt-4 text-sm font-bold">No products found</h3>

            <p className="mt-2 max-w-sm text-xs font-medium leading-6 text-[#85857e]">
              Try changing your search or filters, or add your first product.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#e5e5e0]">
            {products.map((product) => {
              const price = getProductPrice(product);
              const totalStock = getTotalStock(product);

              return (
                <article
                  key={product._id}
                  className="flex flex-col gap-4 px-4 py-5 transition-colors hover:bg-[#fafaf9] sm:flex-row sm:items-center sm:px-5"
                >
                  {/* Product information */}
                  <div className="flex min-w-0 flex-1 items-center gap-4">
                    <div className="relative size-16 shrink-0 overflow-hidden border border-[#e5e5e0] bg-[#f7f7f5] sm:size-20">
                      {product.images[0]?.url ? (
                        <Image
                          src={product.images[0].url}
                          alt={product.images[0].alt}
                          fill
                          sizes="80px"
                          unoptimized
                          className="object-cover"
                        />
                      ) : (
                        <div className="flex size-full items-center justify-center">
                          <LuPackage size={22} className="text-[#a0a09a]" />
                        </div>
                      )}
                    </div>

                    <div className="min-w-0">
                      <h4 className="truncate text-sm font-bold">
                        {product.name}
                      </h4>

                      <p className="mt-1 truncate text-[11px] font-medium text-[#85857e]">
                        {product.slug}
                      </p>

                      <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px] font-semibold text-[#6b6b65]">
                        <span>{product.category?.name ?? "Uncategorized"}</span>

                        <span aria-hidden="true">·</span>

                        <span className="uppercase">{product.audience}</span>
                      </div>
                    </div>
                  </div>

                  {/* Product metrics */}
                  <div className="grid grid-cols-3 gap-3 sm:w-64 sm:shrink-0">
                    <div>
                      <p className="text-[9px] font-bold uppercase tracking-wider text-[#85857e]">
                        Price
                      </p>

                      <p className="mt-2 text-xs font-bold tabular-nums">
                        {price === null ? "—" : formatPrice(price)}
                      </p>
                    </div>

                    <div>
                      <p className="text-[9px] font-bold uppercase tracking-wider text-[#85857e]">
                        Variants
                      </p>

                      <p className="mt-2 text-xs font-bold tabular-nums">
                        {product.variants.length}
                      </p>
                    </div>

                    <div>
                      <p className="text-[9px] font-bold uppercase tracking-wider text-[#85857e]">
                        Stock
                      </p>

                      <p className="mt-2 text-xs font-bold tabular-nums">
                        {totalStock}
                      </p>
                    </div>
                  </div>

                  {/* Status and action */}
                  <div className="flex items-center justify-between gap-4 sm:w-40 sm:shrink-0 sm:justify-end">
                    <span
                      className={`inline-flex items-center px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider ${
                        product.status === "active"
                          ? "bg-[#eaf4ed] text-[#27643b]"
                          : product.status === "draft"
                            ? "bg-[#f1f1ee] text-[#555550]"
                            : "bg-[#f8eeee] text-[#934646]"
                      }`}
                    >
                      {product.status}
                    </span>

                    <div className="flex items-center gap-2">
                      <Link
                        href={`/products/${product._id}`}
                        className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#e5e5e0] px-3 text-xs font-bold hover:bg-[#f7f7f5] disabled:opacity-40"
                      >
                        <LuPencil size={14} />
                        Edit
                      </Link>

                      <button
                        type="button"
                        onClick={() => void handleDeleteProduct(product)}
                        disabled={deletingId !== null}
                        aria-label={`Delete ${product.name}`}
                        title="Delete product"
                        className="inline-flex size-9 items-center justify-center rounded-lg border border-red-200 text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {deletingId === product._id ? (
                          <span className="size-4 animate-spin rounded-full border-2 border-red-200 border-t-red-600" />
                        ) : (
                          <LuTrash2 size={16} />
                        )}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {!loading && !error && pagination.total > 0 && (
          <div className="flex flex-col gap-4 border-t border-[#e5e5e0] px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <p className="text-[11px] font-semibold text-[#85857e]">
              Showing{" "}
              <span className="text-[#171717]">
                {(pagination.page - 1) * pagination.limit + 1}
              </span>{" "}
              to{" "}
              <span className="text-[#171717]">
                {Math.min(pagination.page * pagination.limit, pagination.total)}
              </span>{" "}
              of <span className="text-[#171717]">{pagination.total}</span>{" "}
              products
            </p>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!pagination.hasPreviousPage}
                onClick={() => setPage((current) => current - 1)}
                aria-label="Previous page"
                className="flex size-9 items-center justify-center border border-[#e5e5e0] text-[#171717] transition-colors hover:bg-[#f7f7f5] disabled:cursor-not-allowed disabled:opacity-30"
              >
                <LuChevronLeft size={17} />
              </button>

              <span className="min-w-16 text-center text-xs font-bold tabular-nums">
                {pagination.page} / {Math.max(1, pagination.totalPages)}
              </span>

              <button
                type="button"
                disabled={!pagination.hasNextPage}
                onClick={() => setPage((current) => current + 1)}
                aria-label="Next page"
                className="flex size-9 items-center justify-center border border-[#e5e5e0] text-[#171717] transition-colors hover:bg-[#f7f7f5] disabled:cursor-not-allowed disabled:opacity-30"
              >
                <LuChevronRight size={17} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
