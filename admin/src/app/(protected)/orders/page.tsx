"use client";

import Link from "next/link";

import { useCallback, useEffect, useState } from "react";
import {
  LuSearch,
  LuShoppingBag,
  LuRefreshCw,
  LuChevronLeft,
  LuChevronRight,
  LuPhone,
  LuPackage,
} from "react-icons/lu";

import CustomSelect from "@/components/ui/custom-select";

type OrderStatus =
  | "placed"
  | "confirmed"
  | "processing"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "returned";

type VerificationStatus = "pending" | "verified" | "failed";

type PaymentStatus =
  | "pending"
  | "paid"
  | "failed"
  | "partially_refunded"
  | "refunded";

type Order = {
  _id: string;
  orderNumber: string;
  customer: {
    type: "guest" | "registered";
    name: string;
    phone: string;
    email?: string | null;
  };
  items: {
    productName: string;
    sku: string;
    size?: string | null;
    color?: string | null;
    quantity: number;
    unitPrice: number;
    lineSubtotal: number;
  }[];
  totals: {
    subtotal: number;
    itemDiscountTotal: number;
    deliveryCharge: number;
    courierCost: number;
    shippingDiscount: number;
    discountTotal: number;
    grandTotal: number;
    totalCost: number;
  };
  currency: "BDT";
  payment: {
    method: "cod" | "online";
    status: PaymentStatus;
  };
  verification: {
    status: VerificationStatus;
    method?: string | null;
    verifiedAt?: string | null;
    verifiedBy?: string | null;
  };
  status: OrderStatus;
  fulfillmentStatus: string;
  createdAt: string;
  updatedAt: string;
  confirmedAt?: string | null;
  cancelledAt?: string | null;
  shippedAt?: string | null;
  deliveredAt?: string | null;
};

type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

type OrderListResponse = {
  success: boolean;
  message: string;
  data: {
    orders: Order[];
    pagination: Pagination;
  };
};

const initialPagination: Pagination = {
  page: 1,
  limit: 20,
  total: 0,
  totalPages: 0,
  hasNextPage: false,
  hasPreviousPage: false,
};

const statusOptions = [
  { label: "All order statuses", value: "" },
  { label: "Placed", value: "placed" },
  { label: "Confirmed", value: "confirmed" },
  { label: "Processing", value: "processing" },
  { label: "Shipped", value: "shipped" },
  { label: "Delivered", value: "delivered" },
  { label: "Cancelled", value: "cancelled" },
  { label: "Returned", value: "returned" },
];

const verificationOptions = [
  { label: "All verification statuses", value: "" },
  { label: "Pending verification", value: "pending" },
  { label: "Verified", value: "verified" },
  { label: "Failed", value: "failed" },
];

const paymentOptions = [
  { label: "All payment statuses", value: "" },
  { label: "Pending", value: "pending" },
  { label: "Paid", value: "paid" },
  { label: "Failed", value: "failed" },
  { label: "Partially refunded", value: "partially_refunded" },
  { label: "Refunded", value: "refunded" },
];

const sortOptions = [
  { label: "Newest first", value: "newest" },
  { label: "Oldest first", value: "oldest" },
];

function formatPrice(value: number) {
  return new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency: "BDT",
    maximumFractionDigits: 2,
  }).format(value);
}

function formatDate(value: string | null | undefined) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-BD", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function getStatusLabel(status: string) {
  const labels: Record<string, string> = {
    placed: "Placed",
    confirmed: "Confirmed",
    processing: "Processing",
    shipped: "Shipped",
    delivered: "Delivered",
    cancelled: "Cancelled",
    returned: "Returned",
    pending: "Pending",
    verified: "Verified",
    failed: "Failed",
    paid: "Paid",
    partially_refunded: "Partially refunded",
    refunded: "Refunded",
  };

  return labels[status] ?? status.replaceAll("_", " ");
}

function getStatusClass(status: string) {
  const classes: Record<string, string> = {
    placed: "bg-[#fff5e6] text-[#95601d]",
    pending: "bg-[#fff5e6] text-[#95601d]",
    confirmed: "bg-[#eaf4ed] text-[#27643b]",
    verified: "bg-[#eaf4ed] text-[#27643b]",
    processing: "bg-[#edf2fa] text-[#365b8c]",
    shipped: "bg-[#edf2fa] text-[#365b8c]",
    delivered: "bg-[#eaf4ed] text-[#27643b]",
    paid: "bg-[#eaf4ed] text-[#27643b]",
    failed: "bg-[#f8eeee] text-[#934646]",
    cancelled: "bg-[#f8eeee] text-[#934646]",
    returned: "bg-[#f1f1ee] text-[#555550]",
    refunded: "bg-[#f1f1ee] text-[#555550]",
    partially_refunded: "bg-[#fff5e6] text-[#95601d]",
  };

  return classes[status] ?? "bg-[#f1f1ee] text-[#555550]";
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex w-fit items-center rounded-md px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider ${getStatusClass(status)}`}
    >
      {getStatusLabel(status)}
    </span>
  );
}

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [pagination, setPagination] = useState<Pagination>(initialPagination);

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  const [status, setStatus] = useState("");
  const [verificationStatus, setVerificationStatus] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [sort, setSort] = useState("newest");

  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const queryString = new URLSearchParams({
    page: String(page),
    limit: "20",
    sort,
    ...(search ? { search } : {}),
    ...(status ? { status } : {}),
    ...(verificationStatus ? { verificationStatus } : {}),
    ...(paymentStatus ? { paymentStatus } : {}),
  }).toString();

  const fetchOrders = useCallback(async () => {
    const response = await fetch(`/api/admin/orders?${queryString}`, {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
      headers: {
        Accept: "application/json",
      },
    });

    if (response.status === 401) {
      window.location.replace(
        `/session/refresh?returnTo=${encodeURIComponent("/orders")}`,
      );
      return null;
    }

    const result = (await response.json()) as OrderListResponse;

    if (!response.ok || !result.success || !result.data) {
      throw new Error(result.message || "Unable to load orders.");
    }

    return result.data;
  }, [queryString]);

  useEffect(() => {
    let cancelled = false;

    fetchOrders()
      .then((data) => {
        if (cancelled || !data) return;

        setOrders(data.orders);
        setPagination(data.pagination);
      })
      .catch((err: unknown) => {
        if (cancelled) return;

        setError(err instanceof Error ? err.message : "Unable to load orders.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [fetchOrders, refreshKey]);

  function refreshOrders() {
    setError("");
    setLoading(true);
    setRefreshKey((current) => current + 1);
  }

  function handleSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }

  function handleFilterChange(setter: (value: string) => void, value: string) {
    setPage(1);
    setter(value);
  }

  const pendingVerificationCount = orders.filter(
    (order) =>
      order.verification.status === "pending" && order.status === "placed",
  ).length;

  return (
    <div className="space-y-8">
      {/* Page heading */}
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#85857e]">
          Commerce management
        </p>

        <h1 className="mt-3 text-3xl font-bold tracking-tighter sm:text-4xl">
          Orders
        </h1>

        <p className="mt-3 max-w-2xl text-sm font-medium leading-6 text-[#77776f]">
          Review customer orders, monitor phone verification, payment status and
          order fulfillment.
        </p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[#e5e5e0] bg-white p-4 sm:p-5">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#85857e]">
            Matching orders
          </p>
          <p className="mt-3 text-2xl font-bold tabular-nums">
            {loading ? "—" : pagination.total}
          </p>
        </div>

        <div className="rounded-xl border border-[#e5e5e0] bg-white p-4 sm:p-5">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#85857e]">
            Current page
          </p>
          <p className="mt-3 text-2xl font-bold tabular-nums">
            {loading
              ? "—"
              : `${pagination.page} / ${Math.max(1, pagination.totalPages)}`}
          </p>
        </div>

        <div className="col-span-2 rounded-xl border border-[#e5e5e0] bg-white p-4 sm:col-span-1 sm:p-5">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#85857e]">
            Pending verification on page
          </p>
          <p className="mt-3 flex items-center gap-2 text-2xl font-bold tabular-nums">
            <LuPhone size={19} className="text-[#95601d]" />
            {loading ? "—" : pendingVerificationCount}
          </p>
        </div>
      </div>

      {/* Search and filters */}
      <section className="space-y-5 rounded-2xl border border-border bg-white px-3 py-6 shadow sm:px-5">
        <form
          onSubmit={handleSearch}
          className="mx-auto flex max-w-3xl flex-col gap-3 sm:flex-row"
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
              placeholder="Search order number, customer name or phone..."
              maxLength={100}
              className="h-12 w-full rounded-xl border border-[#e5e5e0] bg-white pl-11 pr-4 text-sm font-medium outline-none placeholder:text-[#a0a09a] focus:border-border-strong"
            />
          </div>

          <button
            type="submit"
            className="h-12 cursor-pointer rounded-xl bg-[#171717] px-7 text-xs font-bold text-white transition-colors hover:bg-[#363636]"
          >
            Search
          </button>
        </form>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <CustomSelect
            label="Order status"
            value={status}
            options={statusOptions}
            onChange={(value) => handleFilterChange(setStatus, value)}
          />

          <CustomSelect
            label="Phone verification"
            value={verificationStatus}
            options={verificationOptions}
            onChange={(value) =>
              handleFilterChange(setVerificationStatus, value)
            }
          />

          <CustomSelect
            label="Payment status"
            value={paymentStatus}
            options={paymentOptions}
            onChange={(value) => handleFilterChange(setPaymentStatus, value)}
          />

          <CustomSelect
            label="Sort orders"
            value={sort}
            options={sortOptions}
            onChange={(value) => handleFilterChange(setSort, value)}
          />
        </div>
      </section>

      {/* Error */}
      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700 sm:flex-row sm:items-center sm:justify-between"
        >
          <p>{error}</p>

          <button
            type="button"
            onClick={refreshOrders}
            className="flex items-center gap-2 text-xs font-bold"
          >
            <LuRefreshCw size={14} />
            Retry
          </button>
        </div>
      )}

      {/* Orders list */}
      <section className="overflow-hidden rounded-2xl border border-[#e5e5e0] bg-white">
        <div className="flex items-center justify-between border-b border-[#e5e5e0] px-4 py-4 sm:px-5">
          <div>
            <h2 className="text-sm font-bold">Order records</h2>
            <p className="mt-1 text-[11px] font-medium text-[#85857e]">
              Customer orders and their current progress
            </p>
          </div>

          <button
            type="button"
            onClick={refreshOrders}
            disabled={loading}
            aria-label="Refresh orders"
            className="flex size-9 items-center justify-center rounded-lg border border-[#e5e5e0] text-[#555550] hover:bg-[#f7f7f5] disabled:opacity-40"
          >
            <LuRefreshCw size={15} className={loading ? "animate-spin" : ""} />
          </button>
        </div>

        {loading ? (
          <div className="flex min-h-64 flex-col items-center justify-center gap-3">
            <div className="size-6 animate-spin rounded-full border-2 border-[#e5e5e0] border-t-[#171717]" />
            <p className="text-xs font-semibold text-[#85857e]">
              Loading orders...
            </p>
          </div>
        ) : error ? (
          <div className="flex min-h-48 flex-col items-center justify-center gap-3 px-5 text-center">
            <LuShoppingBag size={27} className="text-[#a0a09a]" />
            <p className="text-sm font-bold">Orders unavailable</p>
            <p className="text-xs font-medium text-[#85857e]">
              Please resolve the error above and try again.
            </p>
          </div>
        ) : orders.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-5 text-center">
            <LuShoppingBag size={30} className="text-[#a0a09a]" />
            <h3 className="mt-4 text-sm font-bold">No orders found</h3>
            <p className="mt-2 max-w-sm text-xs font-medium leading-6 text-[#85857e]">
              No orders match your current search or filters. Try changing them
              or refresh the list.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#e5e5e0]">
            {orders.map((order) => {
              const itemCount = order.items.reduce(
                (total, item) => total + item.quantity,
                0,
              );

              return (
                <article
                  key={order._id}
                  className="space-y-4 px-4 py-5 transition-colors hover:bg-[#fafaf9] sm:px-5"
                >
                  {/* Order header */}
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold">
                          {order.orderNumber}
                        </h3>

                        <span className="rounded-md bg-[#f1f1ee] px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-[#555550]">
                          {order.customer.type}
                        </span>
                      </div>

                      <p className="mt-1 text-[11px] font-medium text-[#85857e]">
                        Placed {formatDate(order.createdAt)}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Link
                        href={`/orders/${order._id}`}
                        className="inline-flex items-center rounded-lg border border-[#e5e5e0] px-3 py-2 text-[10px] font-bold text-[#555550] transition-colors hover:bg-[#f1f1ee]"
                      >
                        View details
                      </Link>
                      <StatusBadge status={order.status} />
                      <StatusBadge status={order.verification.status} />
                    </div>
                  </div>

                  {/* Customer and items */}
                  <div className="grid gap-4 lg:grid-cols-[1fr_1fr_auto] lg:items-center">
                    <div className="min-w-0">
                      <p className="text-[9px] font-bold uppercase tracking-wider text-[#85857e]">
                        Customer
                      </p>

                      <p className="mt-2 truncate text-sm font-bold">
                        {order.customer.name}
                      </p>

                      <a
                        href={`tel:${order.customer.phone}`}
                        className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-[#555550] hover:text-[#171717]"
                      >
                        <LuPhone size={12} />
                        {order.customer.phone}
                      </a>
                    </div>

                    <div className="min-w-0">
                      <p className="text-[9px] font-bold uppercase tracking-wider text-[#85857e]">
                        Items
                      </p>

                      <p className="mt-2 text-xs font-semibold">
                        {itemCount} unit(s) · {order.items.length} product(s)
                      </p>

                      <p className="mt-1 truncate text-[11px] font-medium text-[#85857e]">
                        {order.items
                          .slice(0, 2)
                          .map((item) => item.productName)
                          .join(", ")}
                        {order.items.length > 2 ? " ..." : ""}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-4 sm:w-64">
                      <div>
                        <p className="text-[9px] font-bold uppercase tracking-wider text-[#85857e]">
                          Order total
                        </p>
                        <p className="mt-2 text-sm font-bold tabular-nums">
                          {formatPrice(order.totals.grandTotal)}
                        </p>
                      </div>

                      <div>
                        <p className="text-[9px] font-bold uppercase tracking-wider text-[#85857e]">
                          Product cost
                        </p>
                        <p className="mt-2 text-sm font-semibold tabular-nums text-[#555550]">
                          {formatPrice(order.totals.totalCost)}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Payment and fulfillment */}
                  <div className="flex flex-col gap-3 border-t border-[#eeeeea] pt-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[9px] font-bold uppercase tracking-wider text-[#85857e]">
                        Payment
                      </span>

                      <StatusBadge status={order.payment.status} />

                      <span className="text-[10px] font-semibold text-[#85857e]">
                        {order.payment.method.toUpperCase()}
                      </span>

                      <span className="mx-1 text-[#d0d0ca]">|</span>

                      <span className="text-[9px] font-bold uppercase tracking-wider text-[#85857e]">
                        Fulfillment
                      </span>

                      <span className="text-[10px] font-bold text-[#555550]">
                        {getStatusLabel(order.fulfillmentStatus)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-[10px] font-semibold text-[#85857e]">
                      {order.verification.status === "pending" &&
                      order.status === "placed" ? (
                        <>
                          <LuPhone size={13} className="text-[#95601d]" />
                          Awaiting phone verification
                        </>
                      ) : (
                        <>
                          <LuPackage size={13} />
                          Order progress
                        </>
                      )}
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
              orders
            </p>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!pagination.hasPreviousPage}
                onClick={() => setPage((current) => current - 1)}
                aria-label="Previous page"
                className="flex size-9 items-center justify-center rounded-lg border border-[#e5e5e0] hover:bg-[#f7f7f5] disabled:cursor-not-allowed disabled:opacity-30"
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
                className="flex size-9 items-center justify-center rounded-lg border border-[#e5e5e0] hover:bg-[#f7f7f5] disabled:cursor-not-allowed disabled:opacity-30"
              >
                <LuChevronRight size={17} />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
