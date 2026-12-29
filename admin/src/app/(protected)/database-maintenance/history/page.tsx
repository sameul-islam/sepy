"use client";

import { useCallback, useEffect, useState } from "react";
import {
  LuDatabase,
  LuRefreshCw,
  LuChevronLeft,
  LuChevronRight,
  LuShieldCheck,
  LuUser,
  LuClock3,
  LuTrash2,
  LuLayers3,
  LuCopy,
  LuCheck,
} from "react-icons/lu";

import CustomSelect from "@/components/ui/custom-select";

type MaintenanceCollection = {
  collection: string;
  deletedCount: number;
};

type MaintenanceLog = {
  id: string;
  admin: {
    id: string;
    email: string;
  } | null;
  action: string;
  operationId: string;
  totalDeleted: number;
  collections: MaintenanceCollection[];
  completedAt: string;
  createdAt: string;
};

type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

type HistoryResponse = {
  success: boolean;
  message: string;
  data: {
    logs: MaintenanceLog[];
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

const actionOptions = [
  { label: "All maintenance actions", value: "" },
  { label: "Orphan cleanup", value: "orphan.cleanup" },
];

function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-BD", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatAction(action: string) {
  if (action === "orphan.cleanup") return "Orphan cleanup";

  return action;
}

function formatCollectionName(value: unknown): string {
  if (typeof value !== "string" || !value.trim()) {
    return "Unknown collection";
  }

  return value.replace(/([a-z])([A-Z])/g, "$1 $2");
}

export default function DatabaseMaintenancePage() {
  const [logs, setLogs] = useState<MaintenanceLog[]>([]);
  const [pagination, setPagination] = useState<Pagination>(initialPagination);

  const [action, setAction] = useState("");
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copiedId, setCopiedId] = useState("");

  const query = new URLSearchParams({
    page: String(page),
    limit: "20",
    ...(action ? { action } : {}),
  }).toString();

  const fetchHistory = useCallback(async () => {
    const response = await fetch(
      `/api/admin/database-maintenance/history?${query}`,
      {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
        headers: {
          Accept: "application/json",
        },
      },
    );

    if (response.status === 401) {
      window.location.replace(
        `/session/refresh?returnTo=${encodeURIComponent(
          "/database-maintenance/history",
        )}`,
      );

      return null;
    }

    const result = (await response.json()) as HistoryResponse;

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Unable to load maintenance history.");
    }

    return result.data;
  }, [query]);

  useEffect(() => {
    let cancelled = false;

    fetchHistory()
      .then((data) => {
        if (cancelled || !data) return;

        setLogs(data.logs);
        setPagination(data.pagination);
        setError("");
      })
      .catch((err: unknown) => {
        if (cancelled) return;

        setError(
          err instanceof Error
            ? err.message
            : "Unable to load maintenance history.",
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [fetchHistory, refreshKey]);

  function refresh() {
    setLoading(true);
    setError("");
    setRefreshKey((value) => value + 1);
  }

  function changeAction(value: string) {
    setLoading(true);
    setError("");
    setPage(1);
    setAction(value);
  }

  async function copyOperationId(operationId: string) {
    try {
      await navigator.clipboard.writeText(operationId);
      setCopiedId(operationId);

      window.setTimeout(() => {
        setCopiedId((current) => (current === operationId ? "" : current));
      }, 2000);
    } catch {
      setError("Unable to copy operation ID.");
    }
  }

  const totalDeleted = logs.reduce((total, log) => total + log.totalDeleted, 0);

  const latestOperation = logs[0];

  return (
    <div className="space-y-8">
      {/* Page heading */}
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#85857e]">
          Administration
        </p>

        <h1 className="mt-3 text-3xl font-bold tracking-tighter sm:text-4xl">
          Maintenance History
        </h1>

        <p className="mt-3 max-w-xl text-sm font-medium leading-6 text-[#77776f]">
          Review completed database maintenance operations and their deletion
          records.
        </p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[#e5e5e0] bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#85857e]">
              Total operations
            </p>

            <LuDatabase size={17} className="text-[#77776f]" />
          </div>

          <p className="mt-4 text-2xl font-bold tabular-nums">
            {loading ? "—" : pagination.total}
          </p>

          <p className="mt-1 text-[10px] font-medium text-[#85857e]">
            Recorded maintenance operations
          </p>
        </div>

        <div className="rounded-xl border border-[#e5e5e0] bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#85857e]">
              Records deleted
            </p>

            <LuTrash2 size={17} className="text-[#77776f]" />
          </div>

          <p className="mt-4 text-2xl font-bold tabular-nums">
            {loading ? "—" : totalDeleted.toLocaleString("en-BD")}
          </p>

          <p className="mt-1 text-[10px] font-medium text-[#85857e]">
            Total on the current page
          </p>
        </div>

        <div className="rounded-xl border border-[#e5e5e0] bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#85857e]">
              Latest operation
            </p>

            <LuClock3 size={17} className="text-[#77776f]" />
          </div>

          <p className="mt-4 text-sm font-bold">
            {loading
              ? "—"
              : latestOperation
                ? formatDate(latestOperation.completedAt)
                : "No operations"}
          </p>

          <p className="mt-1 text-[10px] font-medium text-[#85857e]">
            Most recently completed
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-border bg-white px-4 py-6 shadow sm:px-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <CustomSelect
            label="Maintenance action"
            value={action}
            options={actionOptions}
            onChange={changeAction}
          />

          <div className="flex items-end">
            <button
              type="button"
              onClick={refresh}
              disabled={loading}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-[#e5e5e0] text-xs font-bold text-[#555550] transition-colors hover:bg-[#f7f7f5] disabled:opacity-40"
            >
              <LuRefreshCw
                size={15}
                className={loading ? "animate-spin" : ""}
              />
              Refresh history
            </button>
          </div>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700 sm:flex-row sm:items-center sm:justify-between"
        >
          <p>{error}</p>

          <button type="button" onClick={refresh} className="text-xs font-bold">
            Try again
          </button>
        </div>
      )}

      {/* History */}
      <section className="overflow-hidden rounded-2xl border border-[#e5e5e0] bg-white">
        <div className="flex items-center justify-between border-b border-[#e5e5e0] px-4 py-4 sm:px-5">
          <div>
            <h2 className="text-sm font-bold">Database maintenance records</h2>

            <p className="mt-1 text-[11px] font-medium text-[#85857e]">
              Completed operations and collection-level details
            </p>
          </div>

          <LuShieldCheck size={20} className="text-[#77776f]" />
        </div>

        {loading ? (
          <div className="flex min-h-64 flex-col items-center justify-center gap-3">
            <div className="size-6 animate-spin rounded-full border-2 border-[#e5e5e0] border-t-[#171717]" />

            <p className="text-xs font-semibold text-[#85857e]">
              Loading maintenance history...
            </p>
          </div>
        ) : error ? (
          <div className="flex min-h-48 items-center justify-center px-5 text-center">
            <p className="text-sm font-semibold text-[#85857e]">
              Maintenance history is currently unavailable.
            </p>
          </div>
        ) : logs.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-5 text-center">
            <LuDatabase size={32} className="text-[#a0a09a]" />

            <h3 className="mt-4 text-sm font-bold">
              No maintenance records found
            </h3>

            <p className="mt-2 max-w-sm text-xs font-medium leading-6 text-[#85857e]">
              Completed database maintenance operations will appear here
              automatically.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#e5e5e0]">
            {logs.map((log) => (
              <article
                key={log.id}
                className="space-y-5 px-4 py-5 transition-colors hover:bg-[#fafaf9] sm:px-5"
              >
                {/* Operation heading */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-full border border-[#e5e5e0] bg-[#f7f7f5]">
                      <LuDatabase size={17} className="text-[#555550]" />
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold">
                          {formatAction(log.action)}
                        </h3>

                        <span className="rounded-md bg-[#eaf4ed] px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-[#27643b]">
                          Completed
                        </span>
                      </div>

                      <p className="mt-2 text-[10px] font-medium text-[#85857e]">
                        Operation ID
                      </p>

                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <span className="break-all font-mono text-[10px] text-[#555550]">
                          {log.operationId}
                        </span>

                        <button
                          type="button"
                          onClick={() => copyOperationId(log.operationId)}
                          aria-label="Copy operation ID"
                          title="Copy operation ID"
                          className="flex size-7 shrink-0 items-center justify-center rounded-md border border-[#e5e5e0] text-[#77776f] transition-colors hover:bg-white hover:text-[#171717]"
                        >
                          {copiedId === log.operationId ? (
                            <LuCheck size={13} />
                          ) : (
                            <LuCopy size={13} />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-[10px] font-semibold text-[#85857e]">
                    <LuClock3 size={13} />

                    {formatDate(log.completedAt)}
                  </div>
                </div>

                {/* Operation summary */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-[#e5e5e0] bg-[#fafaf9] p-4">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#85857e]">
                      Total records deleted
                    </p>

                    <p className="mt-2 text-2xl font-bold tabular-nums">
                      {log.totalDeleted.toLocaleString("en-BD")}
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#e5e5e0] bg-[#fafaf9] p-4">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#85857e]">
                      Collections processed
                    </p>

                    <p className="mt-2 text-2xl font-bold tabular-nums">
                      {log.collections.length}
                    </p>
                  </div>
                </div>

                {/* Collection breakdown */}
                <div>
                  <div className="mb-3 flex items-center gap-2">
                    <LuLayers3 size={15} className="text-[#77776f]" />

                    <h4 className="text-[11px] font-bold">
                      Collection breakdown
                    </h4>
                  </div>

                  <div className="overflow-hidden rounded-xl border border-[#e5e5e0]">
                    {log.collections.map((item, index) => (
                      <div
                        key={`${item.collection}-${index}`}
                        className="flex items-center justify-between gap-3 border-b border-[#e5e5e0] px-3 py-3 last:border-b-0 sm:px-4"
                      >
                        <span className="text-xs font-semibold text-[#555550]">
                          {formatCollectionName(item.collection)}
                        </span>

                        <span className="shrink-0 rounded-md bg-[#f1f1ee] px-2.5 py-1 text-[10px] font-bold tabular-nums text-[#555550]">
                          {item.deletedCount.toLocaleString("en-BD")} deleted
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Admin details */}
                <div className="flex flex-col gap-2 border-t border-[#e5e5e0] pt-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center gap-2">
                    <LuUser size={14} className="shrink-0 text-[#85857e]" />

                    <div className="min-w-0">
                      <p className="text-[9px] font-bold uppercase tracking-wider text-[#85857e]">
                        Performed by
                      </p>

                      <p className="mt-1 break-all text-[11px] font-semibold text-[#555550]">
                        {log.admin?.email ?? "Admin account unavailable"}
                      </p>
                    </div>
                  </div>

                  <p className="text-[10px] font-medium text-[#85857e]">
                    Record created: {formatDate(log.createdAt)}
                  </p>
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
              records
            </p>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!pagination.hasPreviousPage}
                onClick={() => {
                  setLoading(true);
                  setPage((value) => value - 1);
                }}
                aria-label="Previous page"
                className="flex size-9 items-center justify-center border border-[#e5e5e0] hover:bg-[#f7f7f5] disabled:cursor-not-allowed disabled:opacity-30"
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
                  setPage((value) => value + 1);
                }}
                aria-label="Next page"
                className="flex size-9 items-center justify-center border border-[#e5e5e0] hover:bg-[#f7f7f5] disabled:cursor-not-allowed disabled:opacity-30"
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
