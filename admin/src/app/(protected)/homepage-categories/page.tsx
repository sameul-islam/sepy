"use client";

import Image from "next/image";

import { useCallback, useEffect, useState } from "react";
import { LuCheck, LuRefreshCw, LuSave, LuImage } from "react-icons/lu";

type Department = "women" | "men";

type Category = {
  _id: string;
  name: string;
  slug: string;
  images?: {
    women?: string;
    men?: string;
    default?: string;
  };
  isActive: boolean;
};

type CategoriesResponse = {
  success: boolean;
  message: string;
  data: {
    categories: Category[];
  };
};

type HomepageConfigResponse = {
  success: boolean;
  message: string;
  data: {
    department: Department;
    categoryIds: string[];
    categories: Category[];
  };
};

export default function HomepageCategoriesPage() {
  const [department, setDepartment] = useState<Department>("women");
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const fetchData = useCallback(async () => {
    const [categoryResponse, homepageResponse] = await Promise.all([
      fetch("/api/categories?isActive=true&page=1&limit=100&sort=name-asc", {
        credentials: "same-origin",
        cache: "no-store",
        headers: { Accept: "application/json" },
      }),
      fetch(`/api/categories/homepage/admin?department=${department}`, {
        credentials: "same-origin",
        cache: "no-store",
        headers: { Accept: "application/json" },
      }),
    ]);

    if (categoryResponse.status === 401 || homepageResponse.status === 401) {
      window.location.replace(
        `/session/refresh?returnTo=${encodeURIComponent("/homepage-categories")}`,
      );
      return null;
    }

    const [categoryResult, homepageResult] = (await Promise.all([
      categoryResponse.json(),
      homepageResponse.json(),
    ])) as [CategoriesResponse, HomepageConfigResponse];

    if (!categoryResponse.ok || !categoryResult.success) {
      throw new Error(categoryResult.message || "Unable to load categories.");
    }

    if (!homepageResponse.ok || !homepageResult.success) {
      throw new Error(
        homepageResult.message || "Unable to load homepage settings.",
      );
    }

    const categoryMap = new Map(
      categoryResult.data.categories.map((category) => [
        category._id,
        category,
      ]),
    );

    // Include configured categories even if they are inactive.
    for (const category of homepageResult.data.categories) {
      categoryMap.set(category._id, category);
    }

    return {
      categories: [...categoryMap.values()],
      selectedIds: homepageResult.data.categoryIds,
    };
  }, [department]);

  useEffect(() => {
    let cancelled = false;

    fetchData()
      .then((data) => {
        if (cancelled || !data) return;

        setCategories(data.categories);
        setSelectedIds(data.selectedIds);
        setError("");
      })
      .catch((err: unknown) => {
        if (cancelled) return;

        setError(
          err instanceof Error
            ? err.message
            : "Unable to load homepage settings.",
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [fetchData, refreshKey]);

  function hasDepartmentImage(category: Category) {
    return Boolean(category.images?.[department] || category.images?.default);
  }

  function toggleCategory(category: Category) {
    if (!hasDepartmentImage(category)) return;

    setNotice("");
    setError("");

    setSelectedIds((current) => {
      if (current.includes(category._id)) {
        return current.filter((id) => id !== category._id);
      }

      if (current.length >= 4) {
        setError("You can select a maximum of four categories.");
        return current;
      }

      return [...current, category._id];
    });
  }

  async function saveSelection() {
    if (saving || selectedIds.length > 4) return;

    setSaving(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch("/api/categories/homepage", {
        method: "PUT",
        credentials: "same-origin",
        cache: "no-store",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          department,
          categoryIds: selectedIds,
        }),
      });

      if (response.status === 401) {
        window.location.replace(
          `/session/refresh?returnTo=${encodeURIComponent("/homepage-categories")}`,
        );
        return;
      }

      const result = (await response.json()) as {
        success: boolean;
        message: string;
      };

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to save homepage categories.",
        );
      }

      setLoading(true);
      setRefreshKey((current) => current + 1);

      setNotice(
        `${department === "women" ? "Women" : "Men"} homepage categories saved successfully.`,
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save homepage categories.",
      );
    } finally {
      setSaving(false);
    }
  }

  function changeDepartment(nextDepartment: Department) {
    if (department === nextDepartment) return;

    setLoading(true);
    setError("");
    setNotice("");
    setDepartment(nextDepartment);
  }

  function refreshData() {
    setLoading(true);
    setError("");
    setNotice("");
    setRefreshKey((current) => current + 1);
  }

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#85857e]">
          Storefront management
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tighter sm:text-4xl">
          Homepage Categories
        </h1>
        <p className="mt-3 max-w-2xl text-sm font-medium leading-6 text-[#77776f]">
          Choose which categories appear in the homepage category discovery
          section for each department.
        </p>
      </div>

      <section className="rounded-2xl border border-[#e5e5e0] bg-white p-4 sm:p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-bold">Choose department</h2>
            <p className="mt-1 text-xs text-[#85857e]">
              Each department has its own featured category selection.
            </p>
          </div>

          <div className="grid grid-cols-2 rounded-xl bg-[#f1f1ee] p-1">
            <button
              type="button"
              onClick={() => changeDepartment("women")}
              aria-pressed={department === "women"}
              className={`h-10 rounded-lg px-5 text-xs font-bold transition-colors ${
                department === "women"
                  ? "bg-[#171717] text-white shadow-sm"
                  : "text-[#66665f] hover:text-[#171717]"
              }`}
            >
              Women
            </button>
            <button
              type="button"
              onClick={() => changeDepartment("men")}
              aria-pressed={department === "men"}
              className={`h-10 rounded-lg px-5 text-xs font-bold transition-colors ${
                department === "men"
                  ? "bg-[#171717] text-white shadow-sm"
                  : "text-[#66665f] hover:text-[#171717]"
              }`}
            >
              Men
            </button>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2 border-y border-[#eeeeea] py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-bold">Featured categories</p>
            <p className="mt-1 text-xs text-[#85857e]">
              Select up to four categories. Selection order determines display
              order.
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

        {loading ? (
          <div className="flex min-h-56 items-center justify-center text-xs font-semibold text-[#85857e]">
            Loading categories...
          </div>
        ) : categories.length === 0 ? (
          <div className="flex min-h-56 flex-col items-center justify-center text-center">
            <LuImage size={28} className="text-[#aaa]" />
            <p className="mt-3 text-sm font-bold">No active categories found</p>
            <p className="mt-1 text-xs text-[#85857e]">
              Create and activate categories before featuring them.
            </p>
          </div>
        ) : (
          <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {categories.map((category) => {
              const selected = selectedIds.includes(category._id);
              const image =
                category.images?.[department] ?? category.images?.default;
              const unavailable = !image;

              return (
                <button
                  key={category._id}
                  type="button"
                  onClick={() => toggleCategory(category)}
                  disabled={
                    unavailable ||
                    (!category.isActive && !selected) ||
                    (!selected && selectedIds.length >= 4)
                  }
                  aria-pressed={selected}
                  className={`relative flex min-h-24 items-center gap-4 rounded-xl border p-4 text-left transition-colors ${
                    selected
                      ? "border-[#171717] bg-[#f7f7f5]"
                      : "border-[#e5e5e0] hover:border-[#aaa]"
                  } disabled:cursor-not-allowed disabled:opacity-40`}
                >
                  <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#efefeb]">
                    {image ? (
                      <Image
                        src={image}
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
                      {category.name}
                    </p>
                    <p className="mt-1 truncate text-[11px] text-[#85857e]">
                      {category.slug}
                    </p>
                    {unavailable && (
                      <p className="mt-1 text-[10px] font-semibold text-red-600">
                        Department image required
                      </p>
                    )}
                    {!category.isActive && (
                      <p className="mt-1 text-[10px] font-semibold text-amber-700">
                        Inactive — remove from homepage or activate category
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
