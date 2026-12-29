"use client";

import { useCallback, useEffect, useState } from "react";
import {
  LuActivity,
  LuRefreshCw,
  LuChevronLeft,
  LuChevronRight,
  LuShieldCheck,
  LuUser,
  LuClock3,
} from "react-icons/lu";

import CustomSelect from "@/components/ui/custom-select";

type AuditLog = {
  id: string;
  eventTitle: string;
  eventDescription: string;
  admin: {
    id: string;
    email: string;
  } | null;
  action: string;
  targetType: string;
  targetId: string;
  details: Record<string, unknown> | null;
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

type AuditResponse = {
  success: boolean;
  message: string;
  data: {
    logs: AuditLog[];
    pagination: Pagination;
  };
};

const actionOptions = [
  { label: "All activities", value: "" },
  {
    label: "Customer status changed",
    value: "customer.status_changed",
  },
  {
    label: "Customer permanently deleted",
    value: "customer.deleted",
  },
  {
    label: "Order verified",
    value: "order.verified",
  },
  {
    label: "Order cancelled",
    value: "order.cancelled",
  },
  {
    label: "Order automatically expired",
    value: "order.expired",
  },
];

const initialPagination: Pagination = {
  page: 1,
  limit: 20,
  total: 0,
  totalPages: 0,
  hasNextPage: false,
  hasPreviousPage: false,
};

function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-BD", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [pagination, setPagination] = useState<Pagination>(initialPagination);

  const [action, setAction] = useState("");
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const query = new URLSearchParams({
    page: String(page),
    limit: "20",
    ...(action ? { action } : {}),
  }).toString();

  const fetchLogs = useCallback(async () => {
    const response = await fetch(`/api/admin/audit-logs?${query}`, {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
      headers: {
        Accept: "application/json",
      },
    });

    if (response.status === 401) {
      window.location.replace(
        `/session/refresh?returnTo=${encodeURIComponent("/audit-logs")}`,
      );
      return null;
    }

    const result = (await response.json()) as AuditResponse;

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Unable to load audit logs.");
    }

    return result.data;
  }, [query]);

  useEffect(() => {
    let cancelled = false;

    fetchLogs()
      .then((data) => {
        if (cancelled || !data) return;

        setLogs(data.logs);
        setPagination(data.pagination);
        setError("");
      })
      .catch((err: unknown) => {
        if (cancelled) return;

        setError(
          err instanceof Error ? err.message : "Unable to load audit logs.",
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [fetchLogs, refreshKey]);

  function refresh() {
    setLoading(true);
    setError("");
    setRefreshKey((value) => value + 1);
  }

  function changeAction(value: string) {
    setLoading(true);
    setPage(1);
    setAction(value);
  }

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#85857e]">
          Administration
        </p>

        <h1 className="mt-3 text-3xl font-bold tracking-tighter sm:text-4xl">
          Activity log
        </h1>

        <p className="mt-3 max-w-xl text-sm font-medium leading-6 text-[#77776f]">
          Review important administrative actions across customer accounts and
          orders.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[#e5e5e0] bg-white p-4 sm:p-5">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#85857e]">
            Total records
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
            Records shown
          </p>

          <p className="mt-3 text-2xl font-bold tabular-nums">
            {loading ? "—" : logs.length}
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-white px-4 py-6 shadow sm:px-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <CustomSelect
            label="Activity type"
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
              Refresh activity
            </button>
          </div>
        </div>
      </div>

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

      <section className="overflow-hidden rounded-2xl border border-[#e5e5e0] bg-white">
        <div className="flex items-center justify-between border-b border-[#e5e5e0] px-4 py-4 sm:px-5">
          <div>
            <h2 className="text-sm font-bold">Administrative history</h2>

            <p className="mt-1 text-[11px] font-medium text-[#85857e]">
              A chronological record of administrative activity
            </p>
          </div>

          <LuShieldCheck size={20} className="text-[#77776f]" />
        </div>

        {loading ? (
          <div className="flex min-h-64 flex-col items-center justify-center gap-3">
            <div className="size-6 animate-spin rounded-full border-2 border-[#e5e5e0] border-t-[#171717]" />

            <p className="text-xs font-semibold text-[#85857e]">
              Loading activity...
            </p>
          </div>
        ) : error ? (
          <div className="flex min-h-48 items-center justify-center px-5 text-center">
            <p className="text-sm font-semibold text-[#85857e]">
              Activity history is currently unavailable.
            </p>
          </div>
        ) : logs.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-5 text-center">
            <LuActivity size={30} className="text-[#a0a09a]" />

            <h3 className="mt-4 text-sm font-bold">No activity recorded</h3>

            <p className="mt-2 max-w-sm text-xs font-medium leading-6 text-[#85857e]">
              Administrative actions will appear here when they are performed.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#e5e5e0]">
            {logs.map((log) => (
              <article
                key={log.id}
                className="space-y-4 px-4 py-5 transition-colors hover:bg-[#fafaf9] sm:px-5"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-full border border-[#e5e5e0] bg-[#f7f7f5]">
                      <LuUser size={17} className="text-[#555550]" />
                    </div>

                    <div className="min-w-0">
                      <p className="break-all text-xs font-bold">
                        {log.admin?.email ?? "System"}
                      </p>

                      <p className="mt-1 text-[10px] font-semibold text-[#85857e]">
                        Administrative action
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-[10px] font-semibold text-[#85857e]">
                    <LuClock3 size={13} />
                    {formatDate(log.createdAt)}
                  </div>
                </div>

                <div className="rounded-xl border border-[#e5e5e0] bg-[#fafaf9] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#555550]">
                      {log.eventTitle}
                    </p>

                    <span className="rounded-md bg-white px-2.5 py-1 text-[9px] font-bold text-[#77776f]">
                      {log.targetType}
                    </span>
                  </div>

                  <p className="mt-3 text-xs font-medium leading-6 text-[#555550]">
                    {log.eventDescription}
                  </p>

                  <div className="mt-4 border-t border-[#e5e5e0] pt-3">
                    <p className="text-[10px] font-semibold text-[#85857e]">
                      Target ID
                    </p>

                    <p className="mt-1 break-all font-mono text-[10px] text-[#555550]">
                      {log.targetId}
                    </p>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[9px] font-bold uppercase tracking-wider text-[#85857e]">
                      {log.action}
                    </span>

                    <span className="text-[9px] font-semibold text-[#85857e]">
                      {log.details
                        ? "Event details available"
                        : "No additional details"}
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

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
