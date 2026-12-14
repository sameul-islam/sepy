"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  LuActivity,
  LuPlus,
  LuSearch,
  LuPencil,
  LuRefreshCw,
  LuChevronLeft,
  LuChevronRight,
  LuX,
  LuArrowUpDown,
  LuPower,
  LuTrash2,
} from "react-icons/lu";

import CustomSelect from "@/components/ui/custom-select";

import ActivityImageUploader, {
  type ActivityImage,
} from "@/components/activities/activity-image-uploader";

type Activity = {
  _id: string;
  name: string;
  slug: string;
  image?: ActivityImage;
  isActive: boolean;
  sortOrder: number;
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

type ActivityListResponse = {
  success: boolean;
  message?: string;
  data: {
    activities: Activity[];
    pagination: Pagination;
  };
};

type UsageResponse = {
  success: boolean;
  message?: string;
  data: {
    activitySlug: string;
    productCount: number;
    inUse: boolean;
  };
};

type FormState = {
  name: string;
  image: ActivityImage | null;
  isActive: boolean;
  sortOrder: string;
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
  { value: "", label: "All activities" },
  { value: "true", label: "Active" },
  { value: "false", label: "Inactive" },
];

const sortOptions = [
  { value: "sort-order", label: "Display order" },
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "name-asc", label: "Name: A to Z" },
  { value: "name-desc", label: "Name: Z to A" },
  { value: "recently-updated", label: "Recently updated" },
];

const emptyForm: FormState = {
  name: "",
  image: null,
  isActive: true,
  sortOrder: "0",
};

export default function ActivitiesPage() {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [pagination, setPagination] = useState<Pagination>(initialPagination);

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("sort-order");
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingActivity, setEditingActivity] = useState<Activity | null>(null);

  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [formError, setFormError] = useState("");

  const [usage, setUsage] = useState<{
    productCount: number;
    loading: boolean;
  } | null>(null);

  const [uploadedPublicIds, setUploadedPublicIds] = useState<string[]>([]);

  const pendingCleanupPublicIdsRef = useRef<Set<string>>(new Set());
  const cleanupLockRef = useRef(false);

  const [isCleaningImages, setIsCleaningImages] = useState(false);

  const [notice, setNotice] = useState("");
  const [noticeError, setNoticeError] = useState("");

  const [deletingId, setDeletingId] = useState<string | null>(null);

  const queryString = new URLSearchParams({
    page: String(page),
    limit: "12",
    sort,
    ...(search ? { search } : {}),
    ...(status ? { isActive: status } : {}),
  }).toString();

  const handleUnauthorized = useCallback(() => {
    const returnTo = `/activities?${queryString}`;

    window.location.replace(
      `/session/refresh?returnTo=${encodeURIComponent(returnTo)}`,
    );
  }, [queryString]);

  const fetchActivities = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(`/api/activities?${queryString}`, {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
        headers: {
          Accept: "application/json",
        },
      });

      if (response.status === 401) {
        handleUnauthorized();
        return;
      }

      const result = (await response.json()) as ActivityListResponse;

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to load activities.");
      }

      setActivities(result.data.activities);
      setPagination(result.data.pagination);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while loading activities.",
      );
    } finally {
      setLoading(false);
    }
  }, [queryString, handleUnauthorized]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchActivities();
    }, 0);

    return () => {
      window.clearTimeout(timer);
    };
  }, [fetchActivities, refreshKey]);

  function handleSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setPage(1);
    setSearch(searchInput.trim());
  }

  function handleStatusChange(value: string) {
    setStatus(value);
    setPage(1);
  }

  function handleSortChange(value: string) {
    setSort(value);
    setPage(1);
  }

  async function queueImageCleanup(publicId: string) {
    const response = await fetch("/api/uploads/delete", {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        purpose: "activity",
        publicId,
      }),
    });

    if (response.status === 401) {
      handleUnauthorized();
      throw new Error("Authentication expired.");
    }

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Unable to queue image cleanup.");
    }
  }

  async function retryPendingActivityImageCleanup(): Promise<boolean> {
    if (cleanupLockRef.current) return false;

    const publicIds = [...pendingCleanupPublicIdsRef.current];

    if (publicIds.length === 0) {
      setNoticeError("");
      return true;
    }

    cleanupLockRef.current = true;
    setIsCleaningImages(true);
    setNoticeError("");

    try {
      const results = await Promise.allSettled(
        publicIds.map((publicId) => queueImageCleanup(publicId)),
      );

      const failedIds = new Set<string>();

      results.forEach((result, index) => {
        const publicId = publicIds[index];

        if (result.status === "rejected") {
          failedIds.add(publicId);
        } else {
          pendingCleanupPublicIdsRef.current.delete(publicId);
        }
      });

      if (failedIds.size > 0) {
        setNoticeError(
          `${failedIds.size} image cleanup request(s) are still pending. Please retry.`,
        );

        return false;
      }

      return true;
    } catch (error) {
      setNoticeError(
        error instanceof Error
          ? error.message
          : "Unable to clean up activity images. Please retry.",
      );

      return false;
    } finally {
      cleanupLockRef.current = false;
      setIsCleaningImages(false);
    }
  }

  async function cleanupUnusedUploads(keepPublicId?: string) {
    const unusedIds = uploadedPublicIds.filter(
      (publicId) => publicId !== keepPublicId,
    );

    if (unusedIds.length === 0) return;

    unusedIds.forEach((publicId) => {
      pendingCleanupPublicIdsRef.current.add(publicId);
    });

    await retryPendingActivityImageCleanup();

    const successfullyQueuedIds = unusedIds.filter(
      (publicId) => !pendingCleanupPublicIdsRef.current.has(publicId),
    );

    if (successfullyQueuedIds.length > 0) {
      setUploadedPublicIds((current) =>
        current.filter((id) => !successfullyQueuedIds.includes(id)),
      );
    }
  }

  async function openCreateModal() {
    setEditingActivity(null);
    setForm(emptyForm);
    setFormError("");
    setUsage(null);
    setUploadedPublicIds([]);
    setModalOpen(true);
  }

  async function openEditModal(activity: Activity) {
    setEditingActivity(activity);

    setForm({
      name: activity.name,
      image: activity.image ?? null,
      isActive: activity.isActive,
      sortOrder: String(activity.sortOrder),
    });

    setFormError("");
    setUsage({
      productCount: 0,
      loading: true,
    });

    setUploadedPublicIds([]);
    setModalOpen(true);

    try {
      const response = await fetch(`/api/activities/${activity._id}`, {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
        headers: {
          Accept: "application/json",
        },
      });

      if (response.status === 401) {
        handleUnauthorized();
        return;
      }

      const result = (await response.json()) as UsageResponse;

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to load product usage.");
      }

      setUsage({
        productCount: result.data.productCount,
        loading: false,
      });
    } catch (err) {
      setUsage(null);

      setFormError(
        err instanceof Error ? err.message : "Unable to load product usage.",
      );
    }
  }

  async function closeModal() {
    if (saving || uploading) return;

    await cleanupUnusedUploads();

    setModalOpen(false);
    setEditingActivity(null);
    setForm(emptyForm);
    setFormError("");
    setUsage(null);
    setUploadedPublicIds([]);
  }

  function updateForm<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({
      ...current,
      [key]: value,
    }));
  }

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (saving || uploading) return;

    const name = form.name.trim();
    const sortOrder = Number(form.sortOrder);

    if (!name) {
      setFormError("Activity name is required.");
      return;
    }

    if (!Number.isSafeInteger(sortOrder) || sortOrder < 0) {
      setFormError("Display order must be a valid non-negative number.");
      return;
    }

    setSaving(true);
    setFormError("");
    setNotice("");
    setNoticeError("");

    try {
      const isEditing = editingActivity !== null;

      const body: Record<string, unknown> = {
        name,
        isActive: form.isActive,
        sortOrder,
      };

      if (form.image) {
        body.image = form.image;
      } else if (isEditing && editingActivity.image) {
        body.image = null;
      }

      const response = await fetch(
        isEditing
          ? `/api/activities/${editingActivity._id}`
          : "/api/activities",
        {
          method: isEditing ? "PATCH" : "POST",
          credentials: "same-origin",
          cache: "no-store",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify(body),
        },
      );

      if (response.status === 401) {
        handleUnauthorized();
        return;
      }

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to save activity.");
      }

      const savedImagePublicId = form.image?.publicId;

      await cleanupUnusedUploads(savedImagePublicId);

      setNotice(
        isEditing
          ? "Activity updated successfully."
          : "Activity created successfully.",
      );

      setModalOpen(false);
      setEditingActivity(null);
      setForm(emptyForm);
      setUsage(null);
      setUploadedPublicIds([]);

      setRefreshKey((current) => current + 1);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : "Something went wrong while saving the activity.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteActivity(activity: Activity) {
    const confirmed = window.confirm(
      `Permanently delete "${activity.name}"?\n\nThis action cannot be undone.\n\nThe activity must not be assigned to any product or selected on the Homepage. Its image will be queued for Cloudinary cleanup.`,
    );

    if (!confirmed) return;

    setDeletingId(activity._id);
    setNotice("");
    setNoticeError("");

    try {
      const response = await fetch(`/api/activities/${activity._id}`, {
        method: "DELETE",
        credentials: "same-origin",
        cache: "no-store",
        headers: {
          Accept: "application/json",
        },
      });

      if (response.status === 401) {
        handleUnauthorized();
        return;
      }

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to delete activity.");
      }

      setNotice(
        `"${activity.name}" has been permanently deleted. Its image cleanup has been queued.`,
      );

      setRefreshKey((current) => current + 1);
    } catch (err) {
      setNoticeError(
        err instanceof Error ? err.message : "Unable to delete activity.",
      );
    } finally {
      setDeletingId(null);
    }
  }

  async function handleDeactivate(activity: Activity) {
    const confirmed = window.confirm(
      `Deactivate "${activity.name}"?\n\nThis activity will no longer appear on the public Homepage. Existing product assignments will be preserved.`,
    );

    if (!confirmed) return;

    setNotice("");
    setNoticeError("");

    try {
      const response = await fetch(`/api/activities/${activity._id}`, {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: {
          Accept: "application/json",
        },
      });

      if (response.status === 401) {
        handleUnauthorized();
        return;
      }

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to deactivate activity.");
      }

      setNotice(
        `"${activity.name}" has been deactivated. Product assignments are preserved.`,
      );

      setRefreshKey((current) => current + 1);
    } catch (err) {
      setNoticeError(
        err instanceof Error ? err.message : "Unable to deactivate activity.",
      );
    }
  }

  return (
    <div className="space-y-8">
      {/* Heading */}
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#85857e]">
            Catalogue management
          </p>

          <h2 className="mt-3 text-3xl font-bold tracking-tighter sm:text-4xl">
            Activities
          </h2>

          <p className="mt-3 max-w-xl text-sm font-medium leading-6 text-[#77776f]">
            Manage activities, their images and product assignments.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void openCreateModal()}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#171717] px-5 text-xs font-bold text-white transition-colors hover:bg-[#363636]"
        >
          <LuPlus size={16} />
          Add activity
        </button>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[#e5e5e0] bg-white p-4 sm:p-5">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#85857e]">
            Total activities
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
            {loading ? "—" : activities.length}
          </p>
        </div>
      </div>

      {/* Notices */}
      {notice && (
        <div
          role="status"
          className="border border-green-200 bg-green-50 px-4 py-3 text-xs font-semibold text-green-800"
        >
          {notice}
        </div>
      )}

      {noticeError && (
        <div
          role="alert"
          className="flex flex-col gap-3 border border-red-200 bg-red-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="text-xs font-semibold text-red-700">{noticeError}</p>

          <button
            type="button"
            onClick={() => void retryPendingActivityImageCleanup()}
            disabled={isCleaningImages}
            className="shrink-0 text-xs font-bold text-red-700 underline disabled:opacity-50"
          >
            {isCleaningImages ? "Retrying..." : "Retry cleanup"}
          </button>
        </div>
      )}

      {/* Search and filters */}
      <div className="space-y-5 rounded-2xl border border-[#e5e5e0] bg-white px-4 py-6 sm:px-6">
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
              placeholder="Search activity name or slug..."
              maxLength={80}
              className="h-12 w-full rounded-xl border border-[#e5e5e0] bg-white pl-11 pr-4 text-sm font-medium outline-none transition-colors placeholder:text-[#a0a09a] focus:border-[#77776f]"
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
            label="Activity status"
            value={status}
            options={statusOptions}
            onChange={handleStatusChange}
          />

          <CustomSelect
            label="Sort activities"
            value={sort}
            options={sortOptions}
            onChange={handleSortChange}
          />
        </div>
      </div>

      {/* Error */}
      {error && (
        <div
          role="alert"
          className="flex flex-col gap-4 border border-red-200 bg-red-50 p-5 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="text-sm font-semibold text-red-700">{error}</p>

          <button
            type="button"
            onClick={() => setRefreshKey((current) => current + 1)}
            className="inline-flex h-10 w-fit items-center gap-2 border border-red-200 px-4 text-xs font-bold text-red-700 hover:bg-red-100"
          >
            <LuRefreshCw size={14} />
            Retry
          </button>
        </div>
      )}

      {/* Activity list */}
      <div className="overflow-hidden rounded-2xl border border-[#e5e5e0] bg-white">
        <div className="flex items-center justify-between border-b border-[#e5e5e0] px-4 py-4 sm:px-5">
          <div>
            <h3 className="text-sm font-bold">Activity catalogue</h3>

            <p className="mt-1 text-[11px] font-medium text-[#85857e]">
              Manage your activities and their current status
            </p>
          </div>

          <LuArrowUpDown
            aria-hidden="true"
            className="text-[#85857e]"
            size={17}
          />
        </div>

        {loading ? (
          <div className="flex min-h-64 flex-col items-center justify-center gap-3">
            <div className="size-6 animate-spin rounded-full border-2 border-[#e5e5e0] border-t-[#171717]" />

            <p className="text-xs font-semibold text-[#85857e]">
              Loading activities...
            </p>
          </div>
        ) : error ? (
          <div className="flex min-h-48 flex-col items-center justify-center gap-3 px-5 text-center">
            <LuActivity size={28} className="text-[#a0a09a]" />

            <p className="text-sm font-bold">Activities unavailable</p>

            <p className="text-xs font-medium text-[#85857e]">
              Please resolve the error above and try again.
            </p>
          </div>
        ) : activities.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-5 text-center">
            <LuActivity size={30} className="text-[#a0a09a]" />

            <h3 className="mt-4 text-sm font-bold">No activities found</h3>

            <p className="mt-2 max-w-sm text-xs font-medium leading-6 text-[#85857e]">
              Try changing your search or filters, or create your first
              activity.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#e5e5e0]">
            {activities.map((activity) => (
              <article
                key={activity._id}
                className="flex flex-col gap-4 px-4 py-5 transition-colors hover:bg-[#fafaf9] sm:flex-row sm:items-center sm:px-5"
              >
                <div className="flex min-w-0 flex-1 items-center gap-4">
                  <div className="relative size-16 shrink-0 overflow-hidden rounded-lg border border-[#e5e5e0] bg-[#f7f7f5] sm:size-20">
                    {activity.image?.url ? (
                      <Image
                        src={activity.image.url}
                        alt={activity.image.alt}
                        fill
                        sizes="80px"
                        unoptimized
                        className="object-cover"
                      />
                    ) : (
                      <div className="flex size-full items-center justify-center">
                        <LuActivity size={23} className="text-[#a0a09a]" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0">
                    <h4 className="truncate text-sm font-bold">
                      {activity.name}
                    </h4>

                    <p className="mt-1 truncate text-[11px] font-medium text-[#85857e]">
                      {activity.slug}
                    </p>

                    <p className="mt-2 text-[10px] font-semibold text-[#77776f]">
                      Display order: {activity.sortOrder}
                      {!activity.image && " · No image"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 sm:shrink-0">
                  <span
                    className={`inline-flex items-center px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider ${
                      activity.isActive
                        ? "bg-[#eaf4ed] text-[#27643b]"
                        : "bg-[#f8eeee] text-[#934646]"
                    }`}
                  >
                    {activity.isActive ? "Active" : "Inactive"}
                  </span>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void openEditModal(activity)}
                      className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#e5e5e0] px-3 text-xs font-bold hover:bg-[#f7f7f5]"
                    >
                      <LuPencil size={14} />
                      Edit
                    </button>

                    {activity.isActive && (
                      <button
                        type="button"
                        onClick={() => void handleDeactivate(activity)}
                        aria-label={`Deactivate ${activity.name}`}
                        title="Deactivate activity"
                        className="inline-flex size-9 items-center justify-center rounded-lg border border-red-200 text-red-600 transition-colors hover:bg-red-50"
                      >
                        <LuPower size={15} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleDeleteActivity(activity)}
                      disabled={deletingId !== null}
                      aria-label={`Delete ${activity.name}`}
                      title="Permanently delete activity"
                      className="inline-flex size-9 items-center justify-center rounded-lg border border-red-200 text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {deletingId === activity._id ? (
                        <span className="size-4 animate-spin rounded-full border-2 border-red-200 border-t-red-600" />
                      ) : (
                        <LuTrash2 size={15} />
                      )}
                    </button>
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
              activities
            </p>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!pagination.hasPreviousPage}
                onClick={() => setPage((current) => current - 1)}
                aria-label="Previous page"
                className="flex size-9 items-center justify-center rounded-lg border border-[#e5e5e0] transition-colors hover:bg-[#f7f7f5] disabled:cursor-not-allowed disabled:opacity-30"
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
                className="flex size-9 items-center justify-center rounded-lg border border-[#e5e5e0] transition-colors hover:bg-[#f7f7f5] disabled:cursor-not-allowed disabled:opacity-30"
              >
                <LuChevronRight size={17} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Create / Edit modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-3 py-8 sm:p-6"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              void closeModal();
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="activity-modal-title"
            className="my-auto w-full max-w-2xl overflow-hidden rounded-2xl border border-[#e5e5e0] bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#e5e5e0] px-5 py-4 sm:px-6">
              <div>
                <h3 id="activity-modal-title" className="text-lg font-bold">
                  {editingActivity ? "Edit activity" : "Create activity"}
                </h3>

                <p className="mt-1 text-[11px] font-medium text-[#85857e]">
                  Manage activity information and image.
                </p>
              </div>

              <button
                type="button"
                onClick={() => void closeModal()}
                disabled={saving || uploading}
                aria-label="Close dialog"
                className="flex size-9 items-center justify-center rounded-lg border border-[#e5e5e0] transition-colors hover:bg-[#f7f7f5] disabled:opacity-40"
              >
                <LuX size={17} />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-6 p-5 sm:p-6">
              {formError && (
                <div
                  role="alert"
                  className="border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold leading-5 text-red-700"
                >
                  {formError}
                </div>
              )}

              <div className="grid gap-6 sm:grid-cols-2">
                <div className="space-y-5">
                  <label className="block space-y-2">
                    <span className="text-xs font-bold text-[#252521]">
                      Activity name *
                    </span>

                    <input
                      type="text"
                      value={form.name}
                      onChange={(event) =>
                        updateForm("name", event.target.value)
                      }
                      required
                      maxLength={100}
                      disabled={saving}
                      placeholder="e.g. Training"
                      className="h-11 w-full rounded-lg border border-[#e5e5e0] px-3 text-sm font-medium outline-none focus:border-[#77776f] disabled:bg-[#f7f7f5]"
                    />
                  </label>

                  <label className="block space-y-2">
                    <span className="text-xs font-bold text-[#252521]">
                      Display order
                    </span>

                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={form.sortOrder}
                      onChange={(event) =>
                        updateForm("sortOrder", event.target.value)
                      }
                      disabled={saving}
                      className="h-11 w-full rounded-lg border border-[#e5e5e0] px-3 text-sm font-medium outline-none focus:border-[#77776f] disabled:bg-[#f7f7f5]"
                    />

                    <span className="block text-[10px] leading-5 text-[#85857e]">
                      Lower numbers appear earlier when sorted by display order.
                    </span>
                  </label>

                  <label className="flex items-center gap-3 rounded-lg border border-[#e5e5e0] p-3">
                    <input
                      type="checkbox"
                      checked={form.isActive}
                      onChange={(event) =>
                        updateForm("isActive", event.target.checked)
                      }
                      disabled={saving}
                      className="size-4 accent-[#171717]"
                    />

                    <span>
                      <span className="block text-xs font-bold">
                        Active activity
                      </span>

                      <span className="mt-1 block text-[10px] text-[#85857e]">
                        Inactive activities are hidden from the public Homepage.
                      </span>
                    </span>
                  </label>

                  {editingActivity && (
                    <div className="rounded-lg border border-[#e5e5e0] bg-[#fafaf8] p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#85857e]">
                        Product assignments
                      </p>

                      <p className="mt-2 text-xl font-bold tabular-nums">
                        {usage?.loading ? "—" : (usage?.productCount ?? "—")}
                      </p>

                      <p className="mt-1 text-[10px] leading-5 text-[#85857e]">
                        Products assigned to this activity.
                      </p>

                      <p className="mt-2 break-all text-[10px] text-[#85857e]">
                        Stable slug: {editingActivity.slug}
                      </p>
                    </div>
                  )}
                </div>

                <ActivityImageUploader
                  value={form.image}
                  onChange={(image) => updateForm("image", image)}
                  onUploadingChange={setUploading}
                  onUploadComplete={(image) => {
                    setUploadedPublicIds((current) =>
                      current.includes(image.publicId)
                        ? current
                        : [...current, image.publicId],
                    );
                  }}
                  disabled={saving}
                />
              </div>

              <div className="rounded-lg border border-[#e5e5e0] bg-[#fafaf8] p-3">
                <p className="text-[11px] font-semibold leading-5 text-[#66665f]">
                  Activity image is optional. However, an image will be required
                  when this activity is selected for the Homepage.
                </p>
              </div>

              <div className="flex flex-col-reverse gap-3 border-t border-[#e5e5e0] pt-5 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => void closeModal()}
                  disabled={saving || uploading}
                  className="h-11 rounded-lg border border-[#e5e5e0] px-5 text-xs font-bold transition-colors hover:bg-[#f7f7f5] disabled:opacity-40"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving || uploading}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#171717] px-6 text-xs font-bold text-white transition-colors hover:bg-[#363636] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving && <LuRefreshCw size={14} className="animate-spin" />}

                  {saving
                    ? "Saving..."
                    : editingActivity
                      ? "Save changes"
                      : "Create activity"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
