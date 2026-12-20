"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  LuDatabase,
  LuShieldCheck,
  LuShieldAlert,
  LuRefreshCw,
  LuTrash2,
  LuHistory,
  LuCheck,
  LuCopy,
  LuArrowRight,
  LuLayers3,
  LuX,
} from "react-icons/lu";
import { TbAlertTriangle } from "react-icons/tb";

const CONFIRMATION_PHRASE = "DELETE_ORPHAN_RECORDS";

type MaintenanceCheck = {
  collection: string;
  issue: string;
  total: number;
  sampleIds: string[];
  truncated?: boolean;
};

type AuditData = {
  status: "healthy" | "issues_found";
  summary: {
    collectionsChecked: number;
    collectionsWithIssues: number;
    issueCount: number;
    sampleLimit: number;
  };
  checks: MaintenanceCheck[];
  generatedAt: string;
};

type PreviewData = {
  status: "clean" | "orphans_found";
  summary: {
    collectionsChecked: number;
    collectionsWithOrphans: number;
    totalOrphans: number;
    previewSampleLimit: number;
  };
  checks: MaintenanceCheck[];
  generatedAt: string;
};

type CleanupData = {
  operationId: string;
  totalDeleted: number;
  collections: {
    collection: string;
    deletedCount: number;
  }[];
  completedAt: string;
};

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

function formatDate(value?: string) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-BD", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatCollectionName(value: string) {
  return value.replace(/([a-z])([A-Z])/g, "$1 $2");
}

async function readResponse<T>(response: Response): Promise<T> {
  const result = (await response.json()) as ApiResponse<T>;

  if (response.status === 401) {
    window.location.replace(
      `/session/refresh?returnTo=${encodeURIComponent(
        "/database-maintenance",
      )}`,
    );

    throw new Error("Authentication required.");
  }

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Database maintenance request failed.");
  }

  return result.data;
}

export default function DatabaseMaintenanceDashboard() {
  const [audit, setAudit] = useState<AuditData | null>(null);
  const [preview, setPreview] = useState<PreviewData | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [showCleanupModal, setShowCleanupModal] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [cleaning, setCleaning] = useState(false);

  const [cleanupResult, setCleanupResult] = useState<CleanupData | null>(null);

  const [cleanupError, setCleanupError] = useState("");
  const [copied, setCopied] = useState(false);

  const loadDashboard = useCallback(async () => {
    const [auditResponse, previewResponse] = await Promise.all([
      fetch("/api/admin/database-maintenance/integrity-audit", {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
        headers: { Accept: "application/json" },
      }),

      fetch("/api/admin/database-maintenance/orphan-preview", {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
        headers: { Accept: "application/json" },
      }),
    ]);

    const [auditData, previewData] = await Promise.all([
      readResponse<AuditData>(auditResponse),
      readResponse<PreviewData>(previewResponse),
    ]);

    setAudit(auditData);
    setPreview(previewData);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const timer = window.setTimeout(() => {
      loadDashboard()
        .catch((err: unknown) => {
          if (!cancelled) {
            setError(
              err instanceof Error
                ? err.message
                : "Unable to load database maintenance dashboard.",
            );
          }
        })
        .finally(() => {
          if (!cancelled) {
            setLoading(false);
          }
        });
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [loadDashboard]);

  async function refreshDashboard() {
    if (refreshing || cleaning) return;

    setRefreshing(true);
    setError("");

    try {
      await loadDashboard();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to refresh database maintenance data.",
      );
    } finally {
      setRefreshing(false);
      setLoading(false);
    }
  }

  function openCleanupModal() {
    setConfirmation("");
    setCleanupError("");
    setCleanupResult(null);
    setShowCleanupModal(true);
  }

  function closeCleanupModal() {
    if (cleaning) return;

    setShowCleanupModal(false);
    setConfirmation("");
    setCleanupError("");
  }

  async function executeCleanup() {
    if (
      cleaning ||
      confirmation !== CONFIRMATION_PHRASE ||
      !preview ||
      preview.summary.totalOrphans <= 0
    ) {
      return;
    }

    setCleaning(true);
    setCleanupError("");
    setCleanupResult(null);

    try {
      // Always run a fresh preview immediately before cleanup.
      const previewResponse = await fetch(
        "/api/admin/database-maintenance/orphan-preview",
        {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
          headers: { Accept: "application/json" },
        },
      );

      const latestPreview = await readResponse<PreviewData>(previewResponse);

      setPreview(latestPreview);

      if (latestPreview.summary.totalOrphans <= 0) {
        throw new Error("No orphan records remain. Cleanup was not necessary.");
      }

      // Backend independently identifies and verifies records
      // inside a database transaction before deleting them.
      const response = await fetch(
        "/api/admin/database-maintenance/orphan-cleanup",
        {
          method: "POST",
          credentials: "same-origin",
          cache: "no-store",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            confirmation: CONFIRMATION_PHRASE,
          }),
        },
      );

      const result = await readResponse<CleanupData>(response);

      setCleanupResult(result);
      setConfirmation("");

      // Refresh both audit and preview after successful cleanup.
      await loadDashboard();
    } catch (err) {
      setCleanupError(
        err instanceof Error
          ? err.message
          : "Unable to complete orphan cleanup.",
      );
    } finally {
      setCleaning(false);
    }
  }

  async function copyOperationId() {
    if (!cleanupResult) return;

    try {
      await navigator.clipboard.writeText(cleanupResult.operationId);
      setCopied(true);

      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCleanupError("Unable to copy operation ID.");
    }
  }

  const totalOrphans = preview?.summary.totalOrphans ?? 0;

  const canCleanup =
    !loading &&
    !refreshing &&
    !cleaning &&
    preview !== null &&
    totalOrphans > 0;

  const combinedChecks = preview?.checks ?? [];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#85857e]">
            Administration
          </p>

          <h1 className="mt-3 text-3xl font-bold tracking-tighter sm:text-4xl">
            Database Maintenance
          </h1>

          <p className="mt-3 max-w-xl text-sm font-medium leading-6 text-[#77776f]">
            Monitor database integrity, inspect orphan records and safely manage
            database maintenance operations.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/database-maintenance/history"
            className="flex h-11 items-center justify-center gap-2 rounded-xl border border-[#e5e5e0] bg-white px-4 text-xs font-bold text-[#555550] transition-colors hover:bg-[#f7f7f5]"
          >
            <LuHistory size={15} />
            Maintenance History
          </Link>

          <button
            type="button"
            onClick={refreshDashboard}
            disabled={refreshing || loading || cleaning}
            className="flex h-11 items-center justify-center gap-2 rounded-xl bg-[#252525] px-4 text-xs font-bold text-white transition-colors hover:bg-black disabled:cursor-not-allowed disabled:opacity-40"
          >
            <LuRefreshCw
              size={15}
              className={refreshing ? "animate-spin" : ""}
            />
            Refresh
          </button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700 sm:flex-row sm:items-center sm:justify-between"
        >
          <p>{error}</p>

          <button
            type="button"
            onClick={refreshDashboard}
            className="text-xs font-bold"
          >
            Try again
          </button>
        </div>
      )}

      {/* Loading */}
      {loading ? (
        <div className="flex min-h-72 flex-col items-center justify-center gap-3 rounded-2xl border border-[#e5e5e0] bg-white">
          <div className="size-7 animate-spin rounded-full border-2 border-[#e5e5e0] border-t-[#171717]" />

          <p className="text-xs font-semibold text-[#85857e]">
            Loading database maintenance data...
          </p>
        </div>
      ) : (
        <>
          {/* Status cards */}
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <div className="rounded-2xl border border-[#e5e5e0] bg-white p-5">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#85857e]">
                  Integrity status
                </p>

                {audit?.status === "healthy" ? (
                  <LuShieldCheck size={19} className="text-[#287344]" />
                ) : (
                  <LuShieldAlert size={19} className="text-amber-600" />
                )}
              </div>

              <p className="mt-5 text-xl font-bold">
                {audit?.status === "healthy"
                  ? "Healthy"
                  : audit
                    ? "Issues found"
                    : "Unavailable"}
              </p>

              <p className="mt-2 text-xs font-medium text-[#85857e]">
                {audit
                  ? `${audit.summary.issueCount.toLocaleString("en-BD")} integrity issues detected`
                  : "Integrity audit data unavailable"}
              </p>
            </div>

            <div className="rounded-2xl border border-[#e5e5e0] bg-white p-5">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#85857e]">
                  Orphan records
                </p>

                {totalOrphans === 0 ? (
                  <LuCheck size={19} className="text-[#287344]" />
                ) : (
                  <TbAlertTriangle size={19} className="text-amber-600" />
                )}
              </div>

              <p className="mt-5 text-2xl font-bold tabular-nums">
                {totalOrphans.toLocaleString("en-BD")}
              </p>

              <p className="mt-2 text-xs font-medium text-[#85857e]">
                {preview?.status === "clean"
                  ? "No orphan records detected"
                  : "Orphan records detected"}
              </p>
            </div>

            <div className="rounded-2xl border border-[#e5e5e0] bg-white p-5">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#85857e]">
                  Collections checked
                </p>

                <LuDatabase size={19} className="text-[#77776f]" />
              </div>

              <p className="mt-5 text-2xl font-bold tabular-nums">
                {audit?.summary.collectionsChecked ?? "—"}
              </p>

              <p className="mt-2 text-xs font-medium text-[#85857e]">
                Customer-related collections
              </p>
            </div>
          </div>

          {/* Audit and Preview details */}
          <section className="overflow-hidden rounded-2xl border border-[#e5e5e0] bg-white">
            <div className="flex flex-col gap-3 border-b border-[#e5e5e0] px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-sm font-bold">Collection inspection</h2>

                <p className="mt-1 text-[11px] font-medium text-[#85857e]">
                  Integrity audit and orphan preview by collection
                </p>
              </div>

              <div className="flex flex-wrap gap-3 text-[10px] font-semibold text-[#85857e]">
                <span>Audit: {formatDate(audit?.generatedAt)}</span>

                <span>Preview: {formatDate(preview?.generatedAt)}</span>
              </div>
            </div>

            {!audit || !preview ? (
              <div className="p-6 text-sm font-semibold text-red-600">
                Collection inspection data is incomplete. Refresh the dashboard
                to try again.
              </div>
            ) : (
              <div className="divide-y divide-[#e5e5e0]">
                {combinedChecks.map((check) => {
                  const auditCheck = audit.checks.find(
                    (item) => item.collection === check.collection,
                  );

                  const hasIssue = (auditCheck?.total ?? 0) > 0;
                  const hasOrphans = check.total > 0;

                  return (
                    <div
                      key={check.collection}
                      className="flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#f5f5f2]">
                          <LuLayers3 size={16} className="text-[#77776f]" />
                        </div>

                        <div className="min-w-0">
                          <p className="text-xs font-bold">
                            {formatCollectionName(check.collection)}
                          </p>

                          <p className="mt-1 text-[10px] font-medium text-[#85857e]">
                            {check.issue.replace(/_/g, " ")}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-md px-2.5 py-1.5 text-[10px] font-bold ${
                            hasIssue
                              ? "bg-amber-50 text-amber-700"
                              : "bg-[#eaf4ed] text-[#27643b]"
                          }`}
                        >
                          Audit: {hasIssue ? auditCheck?.total : "Healthy"}
                        </span>

                        <span
                          className={`rounded-md px-2.5 py-1.5 text-[10px] font-bold ${
                            hasOrphans
                              ? "bg-amber-50 text-amber-700"
                              : "bg-[#eaf4ed] text-[#27643b]"
                          }`}
                        >
                          Orphans: {check.total}
                        </span>

                        {check.truncated && (
                          <span className="rounded-md bg-blue-50 px-2.5 py-1.5 text-[10px] font-bold text-blue-700">
                            Sample limited
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Cleanup action */}
          <section className="overflow-hidden rounded-2xl border border-[#e5e5e0] bg-white">
            <div className="flex items-start gap-3 border-b border-[#e5e5e0] px-5 py-5">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-50">
                <LuTrash2 size={18} className="text-amber-700" />
              </div>

              <div>
                <h2 className="text-sm font-bold">Orphan record cleanup</h2>

                <p className="mt-1 text-xs font-medium leading-6 text-[#85857e]">
                  Permanently delete records that no longer have valid customer
                  or session references.
                </p>
              </div>
            </div>

            <div className="space-y-5 p-5">
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                <div className="flex items-start gap-2">
                  <TbAlertTriangle
                    size={16}
                    className="mt-0.5 shrink-0 text-amber-700"
                  />

                  <div>
                    <p className="text-xs font-bold text-amber-900">
                      Permanent database operation
                    </p>

                    <p className="mt-2 text-xs font-medium leading-6 text-amber-800">
                      Cleanup permanently deletes orphan records. Valid customer
                      accounts are not intended to be deleted by this operation.
                      Review the preview carefully before proceeding.
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#85857e]">
                    Current preview
                  </p>

                  <p className="mt-2 text-2xl font-bold tabular-nums">
                    {totalOrphans.toLocaleString("en-BD")}
                    <span className="ml-2 text-xs font-semibold text-[#85857e]">
                      orphan records
                    </span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={openCleanupModal}
                  disabled={!canCleanup}
                  className="flex h-11 items-center justify-center gap-2 rounded-xl bg-red-700 px-5 text-xs font-bold text-white transition-colors hover:bg-red-800 disabled:cursor-not-allowed disabled:bg-[#bdbdb8]"
                >
                  <LuTrash2 size={15} />
                  Review & Cleanup
                </button>
              </div>

              {preview?.status === "clean" && (
                <p className="text-xs font-semibold text-[#287344]">
                  No cleanup is currently necessary. All inspected collections
                  are clean.
                </p>
              )}
            </div>
          </section>

          {/* Cleanup result */}
          {cleanupResult && (
            <section className="rounded-2xl border border-[#b9dfc5] bg-[#f2faf4] p-5">
              <div className="flex items-start gap-3">
                <LuCheck size={20} className="mt-0.5 shrink-0 text-[#287344]" />

                <div className="min-w-0 flex-1">
                  <h2 className="text-sm font-bold text-[#205c35]">
                    Cleanup completed successfully
                  </h2>

                  <p className="mt-2 text-xs font-medium text-[#477a56]">
                    {cleanupResult.totalDeleted.toLocaleString("en-BD")} orphan
                    records deleted.
                  </p>

                  <div className="mt-4 rounded-xl border border-[#cde5d4] bg-white p-4">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#85857e]">
                      Operation ID
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <span className="break-all font-mono text-xs font-semibold text-[#333]">
                        {cleanupResult.operationId}
                      </span>

                      <button
                        type="button"
                        onClick={copyOperationId}
                        aria-label="Copy operation ID"
                        className="flex size-8 shrink-0 items-center justify-center rounded-md border border-[#e5e5e0] hover:bg-[#f7f7f5]"
                      >
                        {copied ? <LuCheck size={14} /> : <LuCopy size={14} />}
                      </button>
                    </div>

                    <p className="mt-3 text-[10px] font-medium text-[#85857e]">
                      Completed: {formatDate(cleanupResult.completedAt)}
                    </p>
                  </div>

                  <div className="mt-4 space-y-2">
                    {cleanupResult.collections.map((item) => (
                      <div
                        key={item.collection}
                        className="flex items-center justify-between gap-3 text-xs"
                      >
                        <span className="font-semibold text-[#477a56]">
                          {formatCollectionName(item.collection)}
                        </span>

                        <span className="font-bold tabular-nums text-[#205c35]">
                          {item.deletedCount.toLocaleString("en-BD")}
                        </span>
                      </div>
                    ))}
                  </div>

                  <Link
                    href="/database-maintenance/history"
                    className="mt-5 inline-flex items-center gap-2 text-xs font-bold text-[#205c35] hover:underline"
                  >
                    View maintenance history
                    <LuArrowRight size={14} />
                  </Link>
                </div>
              </div>
            </section>
          )}
        </>
      )}

      {/* Cleanup confirmation modal */}
      {showCleanupModal && (
        <div
          className="fixed inset-0 z-100 flex items-center justify-center bg-black/45 p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeCleanupModal();
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="cleanup-dialog-title"
            className="w-full max-w-lg rounded-2xl border border-[#e5e5e0] bg-white p-5 shadow-2xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-red-50">
                  <TbAlertTriangle size={19} className="text-red-700" />
                </div>

                <div>
                  <h2 id="cleanup-dialog-title" className="text-base font-bold">
                    Confirm orphan cleanup
                  </h2>

                  <p className="mt-1 text-xs font-medium text-[#85857e]">
                    This operation permanently deletes orphan records.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={closeCleanupModal}
                disabled={cleaning}
                aria-label="Close confirmation"
                className="flex size-8 items-center justify-center rounded-lg text-[#77776f] hover:bg-[#f5f5f2] disabled:opacity-40"
              >
                <LuX size={17} />
              </button>
            </div>

            <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4">
              <p className="text-xs font-bold text-red-800">Latest preview</p>

              <p className="mt-2 text-2xl font-bold tabular-nums text-red-900">
                {totalOrphans.toLocaleString("en-BD")}
              </p>

              <p className="mt-1 text-[10px] font-medium text-red-700">
                Orphan records currently detected
              </p>
            </div>

            <label
              htmlFor="cleanup-confirmation"
              className="mt-5 block text-xs font-bold"
            >
              Type the confirmation phrase to continue
            </label>

            <p className="mt-2 break-all rounded-lg bg-[#f5f5f2] px-3 py-2 font-mono text-xs font-bold text-[#333]">
              {CONFIRMATION_PHRASE}
            </p>

            <input
              id="cleanup-confirmation"
              type="text"
              autoComplete="off"
              spellCheck={false}
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              disabled={cleaning}
              placeholder="Type the phrase exactly"
              className="mt-3 h-11 w-full rounded-xl border border-[#deded8] px-3 text-sm font-semibold outline-none transition-colors focus:border-[#777] disabled:bg-[#f5f5f2]"
            />

            {cleanupError && (
              <p
                role="alert"
                className="mt-3 text-xs font-semibold leading-5 text-red-700"
              >
                {cleanupError}
              </p>
            )}

            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={closeCleanupModal}
                disabled={cleaning}
                className="h-11 rounded-xl border border-[#e5e5e0] px-5 text-xs font-bold text-[#555550] hover:bg-[#f7f7f5] disabled:opacity-40"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={executeCleanup}
                disabled={
                  cleaning ||
                  confirmation !== CONFIRMATION_PHRASE ||
                  totalOrphans <= 0
                }
                className="flex h-11 items-center justify-center gap-2 rounded-xl bg-red-700 px-5 text-xs font-bold text-white hover:bg-red-800 disabled:cursor-not-allowed disabled:bg-[#bdbdb8]"
              >
                {cleaning ? (
                  <>
                    <LuRefreshCw size={14} className="animate-spin" />
                    Processing...
                  </>
                ) : (
                  <>
                    <LuTrash2 size={14} />
                    Confirm permanent cleanup
                  </>
                )}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
