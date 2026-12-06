"use client";

import Image from "next/image";
import Link from "next/link";
import {
  LuArrowRight,
  LuBoxes,
  LuCircleAlert,
  LuFolder,
  LuPackage,
  LuPackageCheck,
  LuPackageX,
  LuPlus,
  LuRefreshCw,
  LuShoppingBag,
} from "react-icons/lu";
import { useAdminDashboard } from "@/hooks/use-admin-dashboard";

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-BD", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-BD", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

function MetricCard({
  label,
  value,
  description,
  icon,
}: {
  label: string;
  value: number | undefined;
  description: string;
  icon: React.ReactNode;
}) {
  return (
    <article className="min-w-0 border border-[#e5e5e0] rounded-xl bg-white p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#85857e]">
          {label}
        </p>

        <span className="flex size-9 shrink-0 items-center justify-center bg-[#f5f5f2] text-[#55554f] rounded-md">
          {icon}
        </span>
      </div>

      <p className="mt-5 text-3xl font-bold tracking-[-0.04em] tabular-nums">
        {value === undefined ? "—" : value.toLocaleString("en-BD")}
      </p>

      <p className="mt-2 text-[11px] font-medium leading-5 text-[#85857e]">
        {description}
      </p>
    </article>
  );
}

function LoadingCard() {
  return (
    <div className="animate-pulse border border-[#e5e5e0] rounded-xl bg-white p-5 sm:p-6">
      <div className="h-3 w-24 bg-[#eeeeea]" />
      <div className="mt-6 h-8 w-16 bg-[#eeeeea]" />
      <div className="mt-3 h-3 w-32 bg-[#eeeeea]" />
    </div>
  );
}

export default function AdminDashboardView() {
  const { data, loading, error, retry } = useAdminDashboard();

  return (
    <div className="space-y-10">
      {/* Page heading */}
      <section className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#85857e]">
            Business overview
          </p>

          <h1 className="mt-3 text-3xl font-bold tracking-tighter sm:text-4xl">
            Dashboard
          </h1>

          <p className="mt-3 max-w-xl text-sm font-medium leading-6 text-[#77776f]">
            A clear overview of your products, inventory and daily store
            operations.
          </p>
        </div>

        <Link
          href="/products/new"
          className="inline-flex h-11 items-center justify-center gap-2 bg-[#171717] rounded-xl px-5 text-xs font-bold text-white transition-colors hover:bg-[#363636]"
        >
          <LuPlus size={16} />
          Add new product
        </Link>
      </section>

      {/* Error state */}
      {error && (
        <section
          role="alert"
          className="flex flex-col gap-4 border border-red-200 bg-red-50 p-5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <LuCircleAlert size={19} className="mt-0.5 shrink-0 text-red-600" />

            <div>
              <p className="text-sm font-bold text-red-800">
                Dashboard data unavailable
              </p>

              <p className="mt-1 text-xs font-medium leading-5 text-red-700">
                {error}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={retry}
            className="inline-flex h-10 w-fit shrink-0 items-center gap-2 border border-red-200 px-4 text-xs font-bold text-red-700 transition-colors hover:bg-red-100"
          >
            <LuRefreshCw size={14} />
            Try again
          </button>
        </section>
      )}

      {/* Business overview */}
      <section>
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold tracking-tight">
              Business overview
            </h2>

            <p className="mt-1 text-xs font-medium text-[#85857e]">
              Your product catalogue at a glance
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 xl:grid-cols-4">
          {loading ? (
            <>
              <LoadingCard />
              <LoadingCard />
              <LoadingCard />
              <LoadingCard />
            </>
          ) : (
            <>
              <MetricCard
                label="Total products"
                value={data?.products.total}
                description="All products in your catalogue"
                icon={<LuShoppingBag size={18} />}
              />

              <MetricCard
                label="Active products"
                value={data?.products.active}
                description="Products currently active"
                icon={<LuPackageCheck size={18} />}
              />

              <MetricCard
                label="Draft products"
                value={data?.products.draft}
                description="Products not yet published"
                icon={<LuPackage size={18} />}
              />

              <MetricCard
                label="Categories"
                value={data?.categories.active}
                description="Currently active categories"
                icon={<LuFolder size={18} />}
              />
            </>
          )}
        </div>
      </section>

      {/* Inventory overview */}
      <section>
        <div className="mb-4">
          <h2 className="text-base font-bold tracking-tight">
            Inventory overview
          </h2>

          <p className="mt-1 text-xs font-medium text-[#85857e]">
            Stock availability across active products and variants
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-3">
          {loading ? (
            <>
              <LoadingCard />
              <LoadingCard />
              <LoadingCard />
            </>
          ) : (
            <>
              <article className="border border-[#e5e5e0] rounded-xl bg-white p-5 sm:p-6">
                <div className="flex items-center justify-between">
                  <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#85857e]">
                    In stock
                  </p>

                  <LuBoxes size={19} className="text-[#55554f]" />
                </div>

                <p className="mt-5 text-3xl font-bold tabular-nums">
                  {data?.inventory.inStockVariants.toLocaleString("en-BD") ??
                    "—"}
                </p>

                <p className="mt-2 text-[11px] font-medium text-[#85857e]">
                  Variants with more than{" "}
                  {data?.inventory.lowStockThreshold ?? 5} units
                </p>
              </article>

              <article className="border border-[#e5e5e0] rounded-xl bg-white p-5 sm:p-6">
                <div className="flex items-center justify-between">
                  <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#85857e]">
                    Low stock
                  </p>

                  <LuCircleAlert size={19} className="text-[#9a7130]" />
                </div>

                <p className="mt-5 text-3xl font-bold tabular-nums">
                  {data?.inventory.lowStockVariants.toLocaleString("en-BD") ??
                    "—"}
                </p>

                <p className="mt-2 text-[11px] font-medium text-[#85857e]">
                  Variants with 1–{data?.inventory.lowStockThreshold ?? 5} units
                </p>
              </article>

              <article className="border border-[#e5e5e0] rounded-xl bg-white p-5 sm:p-6">
                <div className="flex items-center justify-between">
                  <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#85857e]">
                    Out of stock
                  </p>

                  <LuPackageX size={19} className="text-[#934646]" />
                </div>

                <p className="mt-5 text-3xl font-bold tabular-nums">
                  {data?.inventory.outOfStockVariants.toLocaleString("en-BD") ??
                    "—"}
                </p>

                <p className="mt-2 text-[11px] font-medium text-[#85857e]">
                  Variants with zero available units
                </p>
              </article>
            </>
          )}
        </div>
      </section>

      {/* Recent products */}
      <section className="border border-[#e5e5e0] rounded-xl bg-white">
        <div className="flex flex-col gap-3 border-b border-[#e5e5e0] px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h2 className="text-base font-bold tracking-tight">
              Recent products
            </h2>

            <p className="mt-1 text-xs font-medium text-[#85857e]">
              Your five most recently updated products
            </p>
          </div>

          <Link
            href="/products"
            className="inline-flex w-fit items-center gap-2 text-xs font-bold text-[#55554f] transition-colors hover:text-black"
          >
            View all products
            <LuArrowRight size={15} />
          </Link>
        </div>

        {loading ? (
          <div className="space-y-4 p-5 sm:p-6">
            {[1, 2, 3].map((item) => (
              <div key={item} className="flex animate-pulse items-center gap-4">
                <div className="size-14 shrink-0 bg-[#eeeeea]" />
                <div className="min-w-0 flex-1">
                  <div className="h-3 w-36 max-w-full bg-[#eeeeea]" />
                  <div className="mt-3 h-2.5 w-24 bg-[#eeeeea]" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="px-5 py-12 text-center">
            <p className="text-sm font-bold text-[#55554f]">
              Recent products unavailable
            </p>

            <p className="mt-2 text-xs text-[#85857e]">
              Retry loading the dashboard to see your latest products.
            </p>
          </div>
        ) : !data?.recentProducts.length ? (
          <div className="px-5 py-12 text-center">
            <LuShoppingBag size={28} className="mx-auto text-[#a0a09a]" />

            <p className="mt-4 text-sm font-bold">No products yet</p>

            <p className="mt-2 text-xs font-medium text-[#85857e]">
              Add your first product to start building your catalogue.
            </p>

            <Link
              href="/products/new"
              className="mt-5 inline-flex h-10 items-center bg-[#171717] px-4 text-xs font-bold text-white hover:bg-[#363636]"
            >
              Add your first product
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-[#e5e5e0]">
            {data.recentProducts.map((product) => (
              <article
                key={product.id}
                className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-[#fafaf9] sm:flex-row sm:items-center sm:justify-between sm:px-6"
              >
                <div className="flex min-w-0 items-center gap-4">
                  <div className="relative size-14 shrink-0 overflow-hidden border border-[#e5e5e0] bg-[#f5f5f2]">
                    {product.image?.url ? (
                      <Image
                        src={product.image.url}
                        alt={product.image.alt || product.name}
                        fill
                        sizes="56px"
                        unoptimized
                        className="object-cover"
                      />
                    ) : (
                      <div className="flex size-full items-center justify-center">
                        <LuPackage size={21} className="text-[#a0a09a]" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-bold">
                      {product.name}
                    </h3>

                    <p className="mt-1 truncate text-[11px] font-medium text-[#85857e]">
                      {product.category || "Uncategorized"}
                    </p>

                    <p className="mt-1 text-[10px] font-medium text-[#85857e] sm:hidden">
                      Updated {formatDate(product.updatedAt)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 pl-18 sm:pl-0">
                  <div className="flex items-center gap-4">
                    <span
                      className={`inline-flex px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider ${
                        product.status === "active"
                          ? "bg-[#eaf4ed] text-[#27643b]"
                          : product.status === "draft"
                            ? "bg-[#f1f1ee] text-[#555550]"
                            : "bg-[#f8eeee] text-[#934646]"
                      }`}
                    >
                      {product.status}
                    </span>

                    <span className="hidden text-[10px] font-medium text-[#85857e] sm:inline">
                      {formatDate(product.updatedAt)}
                    </span>
                  </div>

                  <Link
                    href={`/products/${product.id}`}
                    className="text-xs font-bold underline decoration-[#cfcfc8] underline-offset-4 hover:text-[#77776f]"
                  >
                    Edit
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Needs attention */}
      <section>
        <div className="mb-4">
          <h2 className="text-base font-bold tracking-tight">
            Needs attention
          </h2>

          <p className="mt-1 text-xs font-medium text-[#85857e]">
            Items that may need your attention
          </p>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <LoadingCard />
            <LoadingCard />
            <LoadingCard />
          </div>
        ) : error ? (
          <div className="border border-[#e5e5e0] bg-white px-5 py-8 text-center">
            <p className="text-xs font-medium text-[#85857e]">
              Attention summary is unavailable until dashboard data loads.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Link
              href="/products?status=draft"
              className="group flex items-center justify-between gap-4 border border-[#e5e5e0] rounded-xl bg-white p-5 transition-colors hover:bg-[#fafaf9]"
            >
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-[#85857e]">
                  Draft products
                </p>

                <p className="mt-3 text-2xl font-bold tabular-nums">
                  {data?.products.draft ?? 0}
                </p>

                <p className="mt-1 text-[11px] font-medium text-[#85857e]">
                  Not yet published
                </p>
              </div>

              <LuArrowRight
                size={18}
                className="shrink-0 text-[#85857e] transition-transform group-hover:translate-x-1"
              />
            </Link>

            <Link
              href="/products?inventory=low-stock"
              className="group flex items-center justify-between gap-4 border border-[#e5e5e0] rounded-xl bg-white p-5 transition-colors hover:bg-[#fafaf9]"
            >
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-[#85857e]">
                  Low stock products
                </p>

                <p className="mt-3 text-2xl font-bold tabular-nums">
                  {data?.inventory.lowStockProducts ?? 0}
                </p>

                <p className="mt-1 text-[11px] font-medium text-[#85857e]">
                  Products with low-stock variants
                </p>
              </div>

              <LuArrowRight
                size={18}
                className="shrink-0 text-[#85857e] transition-transform group-hover:translate-x-1"
              />
            </Link>

            <Link
              href="/products?inventory=out-of-stock"
              className="group flex items-center justify-between gap-4 border border-[#e5e5e0] rounded-xl bg-white p-5 transition-colors hover:bg-[#fafaf9]"
            >
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-[#85857e]">
                  Out of stock products
                </p>

                <p className="mt-3 text-2xl font-bold tabular-nums">
                  {data?.inventory.outOfStockProducts ?? 0}
                </p>

                <p className="mt-1 text-[11px] font-medium text-[#85857e]">
                  Products with unavailable variants
                </p>
              </div>

              <LuArrowRight
                size={18}
                className="shrink-0 text-[#85857e] transition-transform group-hover:translate-x-1"
              />
            </Link>
          </div>
        )}
      </section>

      {/* Quick actions */}
      <section className="border-t border-[#e5e5e0] pt-7">
        <div className="mb-4">
          <h2 className="text-base font-bold tracking-tight">Quick actions</h2>

          <p className="mt-1 text-xs font-medium text-[#85857e]">
            Get things done quickly
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Link
            href="/products/new"
            className="group flex items-center justify-between gap-4 border border-[#e5e5e0] rounded-xl bg-white p-5 transition-colors hover:border-gray-300 sm:p-6"
          >
            <div className="flex items-center gap-4">
              <span className="flex size-11 shrink-0 items-center justify-center bg-[#171717] text-white">
                <LuPlus size={19} />
              </span>

              <div>
                <p className="text-sm font-bold">Add new product</p>
                <p className="mt-1 text-[11px] font-medium text-[#85857e]">
                  Create a product for your catalogue
                </p>
              </div>
            </div>

            <LuArrowRight
              size={18}
              className="shrink-0 text-[#85857e] transition-transform group-hover:translate-x-1"
            />
          </Link>

          <Link
            href="/products"
            className="group flex items-center justify-between gap-4 border border-[#e5e5e0] rounded-xl bg-white p-5 transition-colors hover:border-gray-300 sm:p-6"
          >
            <div className="flex items-center gap-4">
              <span className="flex size-11 shrink-0 items-center justify-center bg-[#f1f1ee] text-[#171717]">
                <LuShoppingBag size={19} />
              </span>

              <div>
                <p className="text-sm font-bold">Product catalogue</p>
                <p className="mt-1 text-[11px] font-medium text-[#85857e]">
                  Browse and manage all products
                </p>
              </div>
            </div>

            <LuArrowRight
              size={18}
              className="shrink-0 text-[#85857e] transition-transform group-hover:translate-x-1"
            />
          </Link>
        </div>
      </section>

      {/* Data timestamp */}
      {!loading && !error && data?.generatedAt && (
        <p className="text-right text-[10px] font-medium text-[#a0a09a]">
          Dashboard data updated {formatDateTime(data.generatedAt)}
        </p>
      )}
    </div>
  );
}
