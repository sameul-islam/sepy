"use client";

import { useCallback, useEffect, useState } from "react";
import {
  LuSearch,
  LuUsers,
  LuRefreshCw,
  LuChevronLeft,
  LuChevronRight,
  LuEye,
  LuShieldCheck,
  LuShieldAlert,
  LuMail,
  LuCalendarDays,
  LuClock3,
  LuX,
  LuLockKeyhole,
  LuTrash2,
} from "react-icons/lu";

import CustomSelect from "@/components/ui/custom-select";

type CustomerStatus = "pending_verification" | "active" | "suspended";

type Customer = {
  id: string;
  name: string;
  email: string;
  status: CustomerStatus;
  emailVerifiedAt: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
  authMethods: {
    google: boolean;
    password: boolean;
  };
};

type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

type CustomerListResponse = {
  success: boolean;
  message: string;
  data: {
    customers: Customer[];
    pagination: Pagination;
  };
};

type CustomerDetailsResponse = {
  success: boolean;
  message: string;
  data: Customer;
};

type CustomerDeleteResponse = {
  success: boolean;
  message: string;
  data: {
    customerId: string;
    deletedRecords: {
      customer: number;
      customerIdentity: number;
      customerSession: number;
      customerEmailVerification: number;
      customerPasswordReset: number;
      customerEmailChange: number;
      googleOAuthTransaction: number;
    };
  };
};

const initialPagination: Pagination = {
  page: 1,
  limit: 12,
  total: 0,
  totalPages: 0,
  hasNextPage: false,
  hasPreviousPage: false,
};

const statusOptions = [
  { label: "All statuses", value: "" },
  { label: "Active", value: "active" },
  { label: "Suspended", value: "suspended" },
  { label: "Pending verification", value: "pending_verification" },
];

const sortOptions = [
  { label: "Newest first", value: "newest" },
  { label: "Oldest first", value: "oldest" },
  { label: "Name: A to Z", value: "name-asc" },
  { label: "Name: Z to A", value: "name-desc" },
  { label: "Recently updated", value: "recently-updated" },
];

function formatDate(value: string | null | undefined) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-BD", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function getStatusLabel(status: CustomerStatus) {
  if (status === "active") return "Active";
  if (status === "suspended") return "Suspended";
  return "Pending verification";
}

function getStatusClass(status: CustomerStatus) {
  if (status === "active") {
    return "bg-[#eaf4ed] text-[#27643b]";
  }

  if (status === "suspended") {
    return "bg-[#f8eeee] text-[#934646]";
  }

  return "bg-[#fff5e6] text-[#95601d]";
}

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [pagination, setPagination] = useState<Pagination>(initialPagination);

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(
    null,
  );

  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState("");

  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<Customer | null>(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const queryString = new URLSearchParams({
    page: String(page),
    limit: "12",
    sort,
    ...(search ? { search } : {}),
    ...(status ? { status } : {}),
  }).toString();

  const fetchCustomers = useCallback(async () => {
    const response = await fetch(`/api/admin/customers?${queryString}`, {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
      headers: {
        Accept: "application/json",
      },
    });

    if (response.status === 401) {
      window.location.replace(
        `/session/refresh?returnTo=${encodeURIComponent("/customers")}`,
      );
      return null;
    }

    const result = (await response.json()) as CustomerListResponse;

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Unable to load customers.");
    }

    return result.data;
  }, [queryString]);

  useEffect(() => {
    let cancelled = false;

    fetchCustomers()
      .then((data) => {
        if (cancelled || !data) return;

        setCustomers(data.customers);
        setPagination(data.pagination);
        setError("");
      })
      .catch((err: unknown) => {
        if (cancelled) return;

        setError(
          err instanceof Error ? err.message : "Unable to load customers.",
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [fetchCustomers, refreshKey]);

  function refreshCustomers() {
    setLoading(true);
    setError("");
    setNotice("");
    setRefreshKey((current) => current + 1);
  }

  function handleSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextSearch = searchInput.trim();

    setLoading(true);
    setError("");
    setNotice("");
    setPage(1);
    setSearch(nextSearch);
  }

  function handleStatusChange(value: string) {
    setLoading(true);
    setError("");
    setNotice("");
    setPage(1);
    setStatus(value);
  }

  function handleSortChange(value: string) {
    setLoading(true);
    setPage(1);
    setSort(value);
  }

  async function openCustomerDetails(customer: Customer) {
    setSelectedCustomer(customer);
    setDetailsLoading(true);
    setDetailsError("");

    try {
      const response = await fetch(`/api/admin/customers/${customer.id}`, {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
        headers: {
          Accept: "application/json",
        },
      });

      if (response.status === 401) {
        window.location.replace(
          `/session/refresh?returnTo=${encodeURIComponent("/customers")}`,
        );
        return;
      }

      const result = (await response.json()) as CustomerDetailsResponse;

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to load customer details.");
      }

      setSelectedCustomer(result.data);
    } catch (err) {
      setDetailsError(
        err instanceof Error ? err.message : "Unable to load customer details.",
      );
    } finally {
      setDetailsLoading(false);
    }
  }

  async function handleStatusUpdate(customer: Customer) {
    if (updatingId !== null) return;

    const nextStatus = customer.status === "active" ? "suspended" : "active";

    const actionLabel = nextStatus === "suspended" ? "suspend" : "reactivate";

    const confirmed = window.confirm(
      nextStatus === "suspended"
        ? `Are you sure you want to suspend "${customer.name}"?\n\nTheir active sessions will be revoked immediately.`
        : `Are you sure you want to reactivate "${customer.name}"?\n\nThey will be able to sign in again.`,
    );

    if (!confirmed) return;

    setUpdatingId(customer.id);
    setError("");
    setNotice("");

    try {
      const response = await fetch(`/api/admin/customers/${customer.id}`, {
        method: "PATCH",
        credentials: "same-origin",
        cache: "no-store",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          status: nextStatus,
        }),
      });

      if (response.status === 401) {
        window.location.replace(
          `/session/refresh?returnTo=${encodeURIComponent("/customers")}`,
        );
        return;
      }

      const result = (await response.json()) as {
        success: boolean;
        message: string;
      };

      if (!response.ok || !result.success) {
        throw new Error(result.message || `Unable to ${actionLabel} customer.`);
      }

      setNotice(
        nextStatus === "suspended"
          ? "Customer suspended successfully. Active sessions have been revoked."
          : "Customer reactivated successfully.",
      );

      if (selectedCustomer?.id === customer.id) {
        setSelectedCustomer({
          ...selectedCustomer,
          status: nextStatus,
        });
      }

      setLoading(true);
      setRefreshKey((current) => current + 1);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : `Unable to ${actionLabel} customer.`,
      );
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleDeleteCustomer() {
    if (!deleteTarget || deletingId !== null) return;

    if (
      deleteConfirmation.trim().toLowerCase() !==
      deleteTarget.email.trim().toLowerCase()
    ) {
      return;
    }

    const customer = deleteTarget;

    setDeletingId(customer.id);
    setError("");
    setNotice("");

    try {
      const response = await fetch(`/api/admin/customers/${customer.id}`, {
        method: "DELETE",
        credentials: "same-origin",
        cache: "no-store",
        headers: {
          Accept: "application/json",
        },
      });

      if (response.status === 401) {
        window.location.replace(
          `/session/refresh?returnTo=${encodeURIComponent("/customers")}`,
        );
        return;
      }

      const result = (await response.json()) as CustomerDeleteResponse;

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to delete customer.");
      }

      if (result.data.customerId !== customer.id) {
        throw new Error("Unexpected customer deletion response.");
      }

      const deletedRecords = result.data.deletedRecords;

      const relatedRecordsDeleted =
        deletedRecords.customerIdentity +
        deletedRecords.customerSession +
        deletedRecords.customerEmailVerification +
        deletedRecords.customerPasswordReset +
        deletedRecords.customerEmailChange +
        deletedRecords.googleOAuthTransaction;

      setNotice(
        `Customer "${customer.name}" permanently deleted successfully. ${relatedRecordsDeleted} related record(s) deleted.`,
      );

      setDeleteTarget(null);
      setDeleteConfirmation("");

      if (selectedCustomer?.id === customer.id) {
        setSelectedCustomer(null);
      }

      setLoading(true);
      setRefreshKey((current) => current + 1);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete customer.",
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-8">
      {/* Page heading */}
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#85857e]">
          Customer accounts
        </p>

        <h1 className="mt-3 text-3xl font-bold tracking-tighter sm:text-4xl">
          Customers
        </h1>

        <p className="mt-3 max-w-xl text-sm font-medium leading-6 text-[#77776f]">
          Manage customer accounts, authentication methods and account access.
        </p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[#e5e5e0] bg-white p-4 sm:p-5">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#85857e]">
            Total customers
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
            Showing
          </p>

          <p className="mt-3 text-2xl font-bold tabular-nums">
            {loading ? "—" : customers.length}
          </p>
        </div>
      </div>

      {/* Search and filters */}
      <div className="space-y-4 rounded-2xl border border-border px-3 py-8 shadow">
        <form
          onSubmit={handleSearch}
          className="mx-auto flex max-w-3xl flex-col gap-3 pb-5 sm:flex-row"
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
              placeholder="Search customer name or email..."
              maxLength={80}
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

        <div className="grid gap-3 sm:grid-cols-2">
          <CustomSelect
            label="Customer status"
            value={status}
            options={statusOptions}
            onChange={handleStatusChange}
          />

          <CustomSelect
            label="Sort customers"
            value={sort}
            options={sortOptions}
            onChange={handleSortChange}
          />
        </div>
      </div>

      {/* Notices */}
      {notice && (
        <p
          role="status"
          className="border border-green-200 bg-green-50 px-4 py-3 text-sm font-semibold text-green-800"
        >
          {notice}
        </p>
      )}

      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700 sm:flex-row sm:items-center sm:justify-between"
        >
          <p>{error}</p>

          <button
            type="button"
            onClick={refreshCustomers}
            className="flex items-center gap-2 text-xs font-bold"
          >
            <LuRefreshCw size={14} />
            Retry
          </button>
        </div>
      )}

      {/* Customer list */}
      <section className="overflow-hidden rounded-2xl border border-[#e5e5e0] bg-white">
        <div className="flex items-center justify-between border-b border-[#e5e5e0] px-4 py-4 sm:px-5">
          <div>
            <h2 className="text-sm font-bold">Customer accounts</h2>
            <p className="mt-1 text-[11px] font-medium text-[#85857e]">
              Customer profiles and account access status
            </p>
          </div>

          <button
            type="button"
            onClick={refreshCustomers}
            disabled={loading}
            aria-label="Refresh customers"
            className="flex size-9 items-center justify-center rounded-lg border border-[#e5e5e0] text-[#555550] hover:bg-[#f7f7f5] disabled:opacity-40"
          >
            <LuRefreshCw size={15} className={loading ? "animate-spin" : ""} />
          </button>
        </div>

        {loading ? (
          <div className="flex min-h-64 flex-col items-center justify-center gap-3">
            <div className="size-6 animate-spin rounded-full border-2 border-[#e5e5e0] border-t-[#171717]" />

            <p className="text-xs font-semibold text-[#85857e]">
              Loading customers...
            </p>
          </div>
        ) : error ? (
          <div className="flex min-h-48 flex-col items-center justify-center gap-3 px-5 text-center">
            <LuUsers size={27} className="text-[#a0a09a]" />
            <p className="text-sm font-bold">Customers unavailable</p>
            <p className="text-xs font-medium text-[#85857e]">
              Please resolve the error above and try again.
            </p>
          </div>
        ) : customers.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-5 text-center">
            <LuUsers size={30} className="text-[#a0a09a]" />

            <h3 className="mt-4 text-sm font-bold">No customers found</h3>

            <p className="mt-2 max-w-sm text-xs font-medium leading-6 text-[#85857e]">
              Try changing your search or filters.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#e5e5e0]">
            {customers.map((customer) => (
              <article
                key={customer.id}
                className="flex flex-col gap-4 px-4 py-5 transition-colors hover:bg-[#fafaf9] sm:px-5 lg:flex-row lg:items-center"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-full border border-[#e5e5e0] bg-[#f7f7f5] text-sm font-bold text-[#555550]">
                    {customer.name.trim().charAt(0).toUpperCase() || "C"}
                  </div>

                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-bold">
                      {customer.name}
                    </h3>

                    <p className="mt-1 truncate text-xs font-medium text-[#85857e]">
                      {customer.email}
                    </p>

                    <div className="mt-2 flex flex-wrap gap-2">
                      {customer.authMethods.google && (
                        <span className="rounded-md bg-[#f1f1ee] px-2 py-1 text-[9px] font-bold text-[#555550]">
                          GOOGLE
                        </span>
                      )}

                      {customer.authMethods.password && (
                        <span className="rounded-md bg-[#f1f1ee] px-2 py-1 text-[9px] font-bold text-[#555550]">
                          PASSWORD
                        </span>
                      )}

                      {!customer.authMethods.google &&
                        !customer.authMethods.password && (
                          <span className="text-[9px] font-semibold text-[#85857e]">
                            No login method available
                          </span>
                        )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 sm:justify-start lg:w-48 lg:shrink-0">
                  <span
                    className={`inline-flex items-center rounded-md px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider ${getStatusClass(customer.status)}`}
                  >
                    {getStatusLabel(customer.status)}
                  </span>

                  <span className="text-[10px] font-medium text-[#85857e]">
                    {customer.emailVerifiedAt ? "Verified email" : "Unverified"}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3 sm:justify-end lg:w-64 lg:shrink-0">
                  <div className="text-left sm:text-right">
                    <p className="text-[9px] font-bold uppercase tracking-wider text-[#85857e]">
                      Last login
                    </p>

                    <p className="mt-1 text-[11px] font-semibold text-[#555550]">
                      {formatDate(customer.lastLoginAt)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void openCustomerDetails(customer)}
                      aria-label={`View ${customer.name}`}
                      title="View customer"
                      className="inline-flex size-9 items-center justify-center rounded-lg border border-[#e5e5e0] text-[#555550] transition-colors hover:bg-[#f7f7f5]"
                    >
                      <LuEye size={15} />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setDeleteConfirmation("");
                        setDeleteTarget(customer);
                      }}
                      disabled={deletingId !== null || updatingId !== null}
                      aria-label={`Delete ${customer.name}`}
                      title="Delete customer permanently"
                      className="inline-flex size-9 items-center justify-center rounded-lg border border-red-200 text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <LuTrash2 size={15} />
                    </button>

                    {customer.status !== "pending_verification" && (
                      <button
                        type="button"
                        onClick={() => void handleStatusUpdate(customer)}
                        disabled={updatingId !== null}
                        className={`inline-flex h-9 items-center justify-center rounded-lg border px-3 text-[10px] font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                          customer.status === "active"
                            ? "border-red-200 text-red-600 hover:bg-red-50"
                            : "border-green-200 text-green-700 hover:bg-green-50"
                        }`}
                      >
                        {updatingId === customer.id
                          ? "Please wait..."
                          : customer.status === "active"
                            ? "Suspend"
                            : "Reactivate"}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))}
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
              customers
            </p>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!pagination.hasPreviousPage}
                onClick={() => {
                  setLoading(true);
                  setPage((current) => current - 1);
                }}
                aria-label="Previous page"
                className="flex size-9 items-center justify-center border border-[#e5e5e0] text-[#171717] hover:bg-[#f7f7f5] disabled:cursor-not-allowed disabled:opacity-30"
              >
                <LuChevronLeft size={17} />
              </button>

              <span className="min-w-16 text-center text-xs font-bold tabular-nums">
                {pagination.page} / {Math.max(1, pagination.totalPages)}
              </span>

              <button
                type="button"
                disabled={!pagination.hasNextPage}
                onClick={() => {
                  setLoading(true);
                  setPage((current) => current + 1);
                }}
                aria-label="Next page"
                className="flex size-9 items-center justify-center border border-[#e5e5e0] text-[#171717] hover:bg-[#f7f7f5] disabled:cursor-not-allowed disabled:opacity-30"
              >
                <LuChevronRight size={17} />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Customer details drawer */}
      {selectedCustomer && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <button
            type="button"
            aria-label="Close customer details"
            onClick={() => {
              setSelectedCustomer(null);
              setDetailsError("");
            }}
            className="absolute inset-0 bg-black/35"
          />

          <aside
            role="dialog"
            aria-modal="true"
            aria-labelledby="customer-details-title"
            className="relative z-10 flex h-full w-full max-w-xl flex-col overflow-y-auto border-l border-[#e5e5e0] bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#e5e5e0] px-5 py-5 sm:px-7">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#85857e]">
                  Account information
                </p>

                <h2
                  id="customer-details-title"
                  className="mt-2 text-xl font-bold tracking-tight"
                >
                  Customer details
                </h2>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedCustomer(null);
                  setDetailsError("");
                }}
                aria-label="Close drawer"
                className="flex size-9 items-center justify-center rounded-lg border border-[#e5e5e0] hover:bg-[#f7f7f5]"
              >
                <LuX size={17} />
              </button>
            </div>

            {detailsLoading ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-3">
                <div className="size-6 animate-spin rounded-full border-2 border-[#e5e5e0] border-t-[#171717]" />
                <p className="text-xs font-semibold text-[#85857e]">
                  Loading customer details...
                </p>
              </div>
            ) : detailsError ? (
              <div className="m-5 border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700">
                {detailsError}
              </div>
            ) : (
              <div className="space-y-7 p-5 sm:p-7">
                <div className="flex items-center gap-4">
                  <div className="flex size-14 shrink-0 items-center justify-center rounded-full border border-[#e5e5e0] bg-[#f7f7f5] text-lg font-bold">
                    {selectedCustomer.name.trim().charAt(0).toUpperCase() ||
                      "C"}
                  </div>

                  <div className="min-w-0">
                    <h3 className="truncate text-base font-bold">
                      {selectedCustomer.name}
                    </h3>

                    <p className="mt-1 truncate text-xs font-medium text-[#85857e]">
                      {selectedCustomer.email}
                    </p>

                    <span
                      className={`mt-2 inline-flex rounded-md px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider ${getStatusClass(selectedCustomer.status)}`}
                    >
                      {getStatusLabel(selectedCustomer.status)}
                    </span>
                  </div>
                </div>

                <div className="space-y-3">
                  <h3 className="text-[10px] font-bold uppercase tracking-widest text-[#85857e]">
                    Authentication methods
                  </h3>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl border border-[#e5e5e0] p-4">
                      <LuMail size={18} className="text-[#555550]" />
                      <p className="mt-3 text-xs font-bold">Google</p>
                      <p className="mt-1 text-[10px] font-semibold text-[#85857e]">
                        {selectedCustomer.authMethods.google
                          ? "Connected"
                          : "Not connected"}
                      </p>
                    </div>

                    <div className="rounded-xl border border-[#e5e5e0] p-4">
                      <LuLockKeyhole size={18} className="text-[#555550]" />
                      <p className="mt-3 text-xs font-bold">Password</p>
                      <p className="mt-1 text-[10px] font-semibold text-[#85857e]">
                        {selectedCustomer.authMethods.password
                          ? "Available"
                          : "Not configured"}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <h3 className="text-[10px] font-bold uppercase tracking-widest text-[#85857e]">
                    Account information
                  </h3>

                  <div className="divide-y divide-[#e5e5e0] rounded-xl border border-[#e5e5e0]">
                    <div className="flex items-center justify-between gap-4 p-4">
                      <span className="flex items-center gap-2 text-xs font-semibold text-[#77776f]">
                        <LuShieldCheck size={15} />
                        Email verification
                      </span>

                      <span className="text-xs font-bold">
                        {selectedCustomer.emailVerifiedAt
                          ? "Verified"
                          : "Not verified"}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-4 p-4">
                      <span className="flex items-center gap-2 text-xs font-semibold text-[#77776f]">
                        <LuCalendarDays size={15} />
                        Registered
                      </span>

                      <span className="text-right text-xs font-bold">
                        {formatDate(selectedCustomer.createdAt)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-4 p-4">
                      <span className="flex items-center gap-2 text-xs font-semibold text-[#77776f]">
                        <LuClock3 size={15} />
                        Last login
                      </span>

                      <span className="text-right text-xs font-bold">
                        {formatDate(selectedCustomer.lastLoginAt)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-4 p-4">
                      <span className="flex items-center gap-2 text-xs font-semibold text-[#77776f]">
                        <LuRefreshCw size={15} />
                        Last updated
                      </span>

                      <span className="text-right text-xs font-bold">
                        {formatDate(selectedCustomer.updatedAt)}
                      </span>
                    </div>
                  </div>
                </div>

                {selectedCustomer.status !== "pending_verification" && (
                  <div className="border-t border-[#e5e5e0] pt-5">
                    <button
                      type="button"
                      onClick={() => void handleStatusUpdate(selectedCustomer)}
                      disabled={updatingId !== null}
                      className={`flex h-11 w-full items-center justify-center gap-2 rounded-xl border text-xs font-bold transition-colors disabled:opacity-50 ${
                        selectedCustomer.status === "active"
                          ? "border-red-200 text-red-600 hover:bg-red-50"
                          : "border-green-200 text-green-700 hover:bg-green-50"
                      }`}
                    >
                      {selectedCustomer.status === "active" ? (
                        <>
                          <LuShieldAlert size={15} />
                          Suspend customer
                        </>
                      ) : (
                        <>
                          <LuShieldCheck size={15} />
                          Reactivate customer
                        </>
                      )}
                    </button>
                  </div>
                )}
                <div className="border-t border-red-100 pt-5">
                  <h3 className="text-[10px] font-bold uppercase tracking-widest text-red-600">
                    Danger zone
                  </h3>

                  <p className="mt-2 text-xs font-medium leading-6 text-[#77776f]">
                    Permanently delete this customer account and all related
                    authentication records. This action cannot be undone.
                  </p>

                  <button
                    type="button"
                    onClick={() => {
                      setDeleteConfirmation("");
                      setDeleteTarget(selectedCustomer);
                    }}
                    disabled={deletingId !== null || updatingId !== null}
                    className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-red-200 text-xs font-bold text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <LuTrash2 size={15} />
                    Delete customer permanently
                  </button>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}
      {/* Permanent customer deletion confirmation */}
      {deleteTarget && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/40 p-4">
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-customer-title"
            aria-describedby="delete-customer-description"
            className="w-full max-w-md rounded-2xl border border-[#e5e5e0] bg-white p-6 shadow-2xl"
          >
            <div className="flex size-11 items-center justify-center rounded-xl bg-red-50 text-red-600">
              <LuTrash2 size={20} />
            </div>

            <h2
              id="delete-customer-title"
              className="mt-5 text-xl font-bold tracking-tight"
            >
              Delete customer permanently?
            </h2>

            <p
              id="delete-customer-description"
              className="mt-3 text-sm font-medium leading-6 text-[#77776f]"
            >
              You are about to permanently delete this customer and all related
              authentication records. This action cannot be undone.
            </p>

            <div className="mt-5 rounded-xl border border-[#e5e5e0] bg-[#fafaf9] p-4">
              <p className="text-xs font-bold text-[#171717]">
                {deleteTarget.name}
              </p>

              <p className="mt-1 break-all text-xs font-medium text-[#77776f]">
                {deleteTarget.email}
              </p>
            </div>

            <label
              htmlFor="delete-customer-confirmation"
              className="mt-5 block text-xs font-bold text-[#555550]"
            >
              Type the customer email to confirm
            </label>

            <input
              id="delete-customer-confirmation"
              type="email"
              autoComplete="off"
              spellCheck={false}
              value={deleteConfirmation}
              onChange={(event) => setDeleteConfirmation(event.target.value)}
              placeholder="Enter customer email"
              disabled={deletingId !== null}
              className="mt-2 h-11 w-full rounded-xl border border-[#e5e5e0] px-3 text-sm font-medium outline-none focus:border-red-400 disabled:bg-[#f7f7f5]"
            />

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={deletingId !== null}
                onClick={() => {
                  setDeleteTarget(null);
                  setDeleteConfirmation("");
                }}
                className="h-11 rounded-xl border border-[#e5e5e0] px-5 text-xs font-bold text-[#555550] transition-colors hover:bg-[#f7f7f5] disabled:opacity-40"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={() => void handleDeleteCustomer()}
                disabled={
                  deletingId !== null ||
                  deleteConfirmation.trim().toLowerCase() !==
                    deleteTarget.email.trim().toLowerCase()
                }
                className="flex h-11 items-center justify-center gap-2 rounded-xl bg-red-600 px-5 text-xs font-bold text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <LuTrash2 size={14} />
                {deletingId === deleteTarget.id
                  ? "Deleting..."
                  : "Delete permanently"}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
