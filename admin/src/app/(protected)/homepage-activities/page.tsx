"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import {
  LuCheck,
  LuRefreshCw,
  LuSave,
  LuImage,
  LuArrowUp,
  LuArrowDown,
} from "react-icons/lu";

type Activity = {
  _id: string;
  name: string;
  slug: string;
  image?: {
    url: string;
    alt: string;
    publicId: string;
    width: number;
    height: number;
  };
  isActive: boolean;
  sortOrder: number;
};

type ActivityListResponse = {
  success: boolean;
  message?: string;
  data: {
    activities: Activity[];
  };
};

type HomepageConfigResponse = {
  success: boolean;
  message?: string;
  data: {
    activityIds: string[];
    activities: Activity[];
    maxActivities: number;
  };
};

export default function HomepageActivitiesPage() {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const fetchData = useCallback(async () => {
    const [activityResponse, homepageResponse] = await Promise.all([
      fetch("/api/activities?isActive=true&page=1&limit=100&sort=name-asc", {
        credentials: "same-origin",
        cache: "no-store",
        headers: { Accept: "application/json" },
      }),

      fetch("/api/activities/homepage/admin", {
        credentials: "same-origin",
        cache: "no-store",
        headers: { Accept: "application/json" },
      }),
    ]);

    if (activityResponse.status === 401 || homepageResponse.status === 401) {
      window.location.replace(
        `/session/refresh?returnTo=${encodeURIComponent("/homepage-activities")}`,
      );
      return null;
    }

    const [activityResult, homepageResult] = (await Promise.all([
      activityResponse.json(),
      homepageResponse.json(),
    ])) as [ActivityListResponse, HomepageConfigResponse];

    if (!activityResponse.ok || !activityResult.success) {
      throw new Error(activityResult.message || "Unable to load activities.");
    }

    if (!homepageResponse.ok || !homepageResult.success) {
      throw new Error(
        homepageResult.message || "Unable to load homepage activity settings.",
      );
    }

    // Keep configured activities even when inactive.
    const activityMap = new Map(
      activityResult.data.activities.map((activity) => [
        activity._id,
        activity,
      ]),
    );

    for (const activity of homepageResult.data.activities) {
      activityMap.set(activity._id, activity);
    }

    return {
      activities: [...activityMap.values()],
      selectedIds: homepageResult.data.activityIds,
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    fetchData()
      .then((data) => {
        if (cancelled || !data) return;

        setActivities(data.activities);
        setSelectedIds(data.selectedIds);
        setError("");
      })
      .catch((err: unknown) => {
        if (cancelled) return;

        setError(
          err instanceof Error
            ? err.message
            : "Unable to load homepage activities.",
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [fetchData, refreshKey]);

  function toggleActivity(activity: Activity) {
    const selected = selectedIds.includes(activity._id);

    if (!selected && !activity.isActive) return;

    if (!selected && !activity.image?.url) return;

    setError("");
    setNotice("");

    setSelectedIds((current) => {
      if (current.includes(activity._id)) {
        return current.filter((id) => id !== activity._id);
      }

      if (current.length >= 4) {
        setError("You can select a maximum of four activities.");
        return current;
      }

      return [...current, activity._id];
    });
  }

  function moveActivity(index: number, direction: -1 | 1) {
    const nextIndex = index + direction;

    if (nextIndex < 0 || nextIndex >= selectedIds.length) return;

    setSelectedIds((current) => {
      const updated = [...current];

      [updated[index], updated[nextIndex]] = [
        updated[nextIndex],
        updated[index],
      ];

      return updated;
    });

    setError("");
    setNotice("");
  }

  async function saveSelection() {
    if (saving || loading || selectedIds.length > 4) return;

    setSaving(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch("/api/activities/homepage", {
        method: "PUT",
        credentials: "same-origin",
        cache: "no-store",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          activityIds: selectedIds,
        }),
      });

      if (response.status === 401) {
        window.location.replace(
          `/session/refresh?returnTo=${encodeURIComponent("/homepage-activities")}`,
        );
        return;
      }

      const result = (await response.json()) as {
        success: boolean;
        message?: string;
      };

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to save homepage activities.",
        );
      }

      setNotice("Homepage activities saved successfully.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save homepage activities.",
      );
    } finally {
      setSaving(false);
    }
  }

  function refreshData() {
    setLoading(true);
    setError("");
    setNotice("");
    setRefreshKey((current) => current + 1);
  }

  const selectedActivities = selectedIds
    .map((id) => activities.find((activity) => activity._id === id))
    .filter((activity): activity is Activity => Boolean(activity));

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#85857e]">
          Storefront management
        </p>

        <h1 className="mt-3 text-3xl font-bold tracking-tighter sm:text-4xl">
          Homepage Activities
        </h1>

        <p className="mt-3 max-w-2xl text-sm font-medium leading-6 text-[#77776f]">
          Choose which activities appear in the homepage Shop by Activity
          section and arrange their display order.
        </p>
      </div>

      <section className="rounded-2xl border border-[#e5e5e0] bg-white p-4 sm:p-6">
        <div className="flex flex-col gap-2 border-b border-[#eeeeea] pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-bold">Featured activities</h2>

            <p className="mt-1 text-xs text-[#85857e]">
              Select up to four activities. Selection order determines homepage
              display order.
            </p>
          </div>

          <p className="text-xs font-bold tabular-nums">
            {selectedIds.length} / 4 selected
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700"
          >
            {error}
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="mt-4 border border-green-200 bg-green-50 px-4 py-3 text-xs font-semibold text-green-800"
          >
            {notice}
          </div>
        )}

        <div className="mt-5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#85857e]">
            Homepage display order
          </h3>

          {selectedActivities.length === 0 ? (
            <div className="mt-3 flex min-h-28 items-center justify-center rounded-xl border border-dashed border-[#d8d8d2] px-4 text-center text-xs font-medium text-[#85857e]">
              No activities selected. Choose activities below.
            </div>
          ) : (
            <div className="mt-3 space-y-2">
              {selectedActivities.map((activity, index) => (
                <div
                  key={activity._id}
                  className="flex items-center gap-3 rounded-xl border border-[#e5e5e0] bg-[#f9f9f7] p-3"
                >
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#171717] text-xs font-bold text-white">
                    {index + 1}
                  </span>

                  <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#efefeb]">
                    {activity.image?.url ? (
                      <Image
                        src={activity.image.url}
                        alt={activity.image.alt || activity.name}
                        width={96}
                        height={96}
                        unoptimized
                        className="size-full object-cover"
                      />
                    ) : (
                      <LuImage size={19} className="text-[#999]" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold">
                      {activity.name}
                    </p>

                    <p className="mt-1 text-[10px] text-[#85857e]">
                      {activity.isActive ? "Active" : "Inactive"}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveActivity(index, -1)}
                      disabled={index === 0 || saving}
                      aria-label={`Move ${activity.name} up`}
                      className="flex size-9 items-center justify-center rounded-lg border border-[#e5e5e0] hover:bg-white disabled:cursor-not-allowed disabled:opacity-30"
                    >
                      <LuArrowUp size={15} />
                    </button>

                    <button
                      type="button"
                      onClick={() => moveActivity(index, 1)}
                      disabled={
                        index === selectedActivities.length - 1 || saving
                      }
                      aria-label={`Move ${activity.name} down`}
                      className="flex size-9 items-center justify-center rounded-lg border border-[#e5e5e0] hover:bg-white disabled:cursor-not-allowed disabled:opacity-30"
                    >
                      <LuArrowDown size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mt-8 border-t border-[#eeeeea] pt-6">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#85857e]">
              Available activities
            </h3>

            <p className="mt-1 text-xs text-[#85857e]">
              Select active activities with an uploaded image.
            </p>
          </div>

          {loading ? (
            <div className="flex min-h-48 items-center justify-center text-xs font-semibold text-[#85857e]">
              Loading activities...
            </div>
          ) : activities.length === 0 ? (
            <div className="flex min-h-48 flex-col items-center justify-center text-center">
              <LuImage size={28} className="text-[#aaa]" />
              <p className="mt-3 text-sm font-bold">No activities found</p>
              <p className="mt-1 text-xs text-[#85857e]">
                Create activities before featuring them.
              </p>
            </div>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {activities.map((activity) => {
                const selected = selectedIds.includes(activity._id);
                const unavailable = !activity.image?.url;

                const disabled =
                  saving ||
                  (!selected &&
                    (!activity.isActive ||
                      unavailable ||
                      selectedIds.length >= 4));

                return (
                  <button
                    key={activity._id}
                    type="button"
                    onClick={() => toggleActivity(activity)}
                    disabled={disabled}
                    aria-pressed={selected}
                    className={`relative flex min-h-24 items-center gap-3 rounded-xl border p-3 text-left transition-colors ${
                      selected
                        ? "border-[#171717] bg-[#f7f7f5]"
                        : "border-[#e5e5e0] hover:border-[#aaa]"
                    } disabled:cursor-not-allowed disabled:opacity-40`}
                  >
                    <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#efefeb]">
                      {activity.image?.url ? (
                        <Image
                          src={activity.image.url}
                          alt=""
                          width={96}
                          height={96}
                          unoptimized
                          className="size-full object-cover"
                        />
                      ) : (
                        <LuImage size={19} className="text-[#999]" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold">
                        {activity.name}
                      </p>

                      <p className="mt-1 truncate text-[10px] text-[#85857e]">
                        {activity.slug}
                      </p>

                      {unavailable && (
                        <p className="mt-1 text-[10px] font-semibold text-red-600">
                          Image required
                        </p>
                      )}

                      {!activity.isActive && (
                        <p className="mt-1 text-[10px] font-semibold text-amber-700">
                          Inactive
                        </p>
                      )}
                    </div>

                    <span
                      className={`flex size-6 shrink-0 items-center justify-center rounded-full border ${
                        selected
                          ? "border-[#171717] bg-[#171717] text-white"
                          : "border-[#d8d8d2] text-transparent"
                      }`}
                    >
                      <LuCheck size={14} />
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="mt-6 flex flex-col gap-3 border-t border-[#eeeeea] pt-5 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            onClick={refreshData}
            disabled={loading || saving}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-[#e5e5e0] px-5 text-xs font-bold hover:bg-[#f7f7f5] disabled:opacity-50"
          >
            <LuRefreshCw size={14} />
            Refresh
          </button>

          <button
            type="button"
            onClick={() => void saveSelection()}
            disabled={loading || saving}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#171717] px-6 text-xs font-bold text-white hover:bg-[#363636] disabled:opacity-50"
          >
            <LuSave size={15} />
            {saving ? "Saving..." : "Save homepage selection"}
          </button>
        </div>
      </section>
    </div>
  );
}
