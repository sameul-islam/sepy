"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  LuChevronLeft,
  LuChevronRight,
  LuGlobe,
  LuPencil,
  LuRefreshCw,
  LuSearch,
  LuArrowLeft,
  LuMapPin,
} from "react-icons/lu";

import CustomSelect from "@/components/ui/custom-select";

type GeographyLevel =
  | "division"
  | "district"
  | "upazila"
  | "city_corporation"
  | "metro_thana";

type GeographyArea = {
  code: string;
  level: GeographyLevel;
  parentCode: string | null;
  name: {
    local: string;
    en: string;
  };
  slug: string;
  isActive: boolean;
  sortOrder: number;
  source: "open_admin_data" | "admin";
  createdAt?: string;
  updatedAt?: string;
};

type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

type GeographyResponse = {
  success: boolean;
  message: string;
  data: {
    areas: GeographyArea[];
    pagination: Pagination;
  };
};

type EditForm = {
  local: string;
  en: string;
  sortOrder: string;
  isActive: boolean;
};

const initialPagination: Pagination = {
  page: 1,
  limit: 50,
  total: 0,
  totalPages: 0,
  hasNextPage: false,
  hasPreviousPage: false,
};

const levelLabels: Record<GeographyLevel, string> = {
  division: "Division",
  district: "District",
  upazila: "Upazila",
  city_corporation: "City Corporation",
  metro_thana: "Metro Thana",
};

const levelOptions = [
  { label: "All levels", value: "" },
  { label: "Division", value: "division" },
  { label: "District", value: "district" },
  { label: "Upazila", value: "upazila" },
  { label: "City Corporation", value: "city_corporation" },
  { label: "Metro Thana", value: "metro_thana" },
];

const statusOptions = [
  { label: "All statuses", value: "" },
  { label: "Active", value: "true" },
  { label: "Inactive", value: "false" },
];

const sortOptions = [
  { label: "Default order", value: "sort-order" },
  { label: "Name A–Z", value: "name-asc" },
  { label: "Name Z–A", value: "name-desc" },
];

const emptyForm: EditForm = {
  local: "",
  en: "",
  sortOrder: "0",
  isActive: true,
};

function getErrorMessage(result: unknown, fallback: string) {
  if (
    typeof result === "object" &&
    result !== null &&
    "message" in result &&
    typeof result.message === "string"
  ) {
    return result.message;
  }

  return fallback;
}

export default function GeographyPage() {
  const [areas, setAreas] = useState<GeographyArea[]>([]);
  const [pagination, setPagination] = useState<Pagination>(initialPagination);

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [level, setLevel] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("sort-order");
  const [parentCode, setParentCode] = useState("");
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const [editingArea, setEditingArea] = useState<GeographyArea | null>(null);
  const [form, setForm] = useState<EditForm>(emptyForm);

  const fetchAreas = useCallback(async () => {
    const params = new URLSearchParams({
      page: String(page),
      limit: "50",
      sort,
    });

    if (search) params.set("search", search);
    if (level) params.set("level", level);
    if (status) params.set("isActive", status);
    if (parentCode) params.set("parentCode", parentCode);

    const response = await fetch(`/api/admin/geography?${params}`, {
      credentials: "same-origin",
      cache: "no-store",
      headers: { Accept: "application/json" },
    });

    if (response.status === 401) {
      window.location.replace(
        `/session/refresh?returnTo=${encodeURIComponent("/geography")}`,
      );
      return null;
    }

    const result = (await response.json()) as GeographyResponse;

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Unable to load geography records.");
    }

    return result.data;
  }, [page, search, level, status, sort, parentCode]);

  useEffect(() => {
    let cancelled = false;

    fetchAreas()
      .then((data) => {
        if (cancelled || !data) return;

        setAreas(data.areas);
        setPagination(data.pagination);
        setError("");
      })
      .catch((err: unknown) => {
        if (cancelled) return;

        setError(
          err instanceof Error
            ? err.message
            : "Unable to load geography records.",
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [fetchAreas, refreshKey]);

  function refresh() {
    setLoading(true);
    setError("");
    setNotice("");
    setRefreshKey((current) => current + 1);
  }

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setPage(1);
    setSearch(searchInput.trim());
    setError("");
    setNotice("");
    setLoading(true);

    if (searchInput.trim() === search && page === 1) {
      setRefreshKey((current) => current + 1);
    }
  }

  function handleFilterChange(key: "level" | "status" | "sort", value: string) {
    setPage(1);
    setLoading(true);
    setError("");
    setNotice("");

    if (key === "level") setLevel(value);
    if (key === "status") setStatus(value);
    if (key === "sort") setSort(value);
  }

  function openChildren(area: GeographyArea) {
    if (area.level !== "division" && area.level !== "district") {
      return;
    }

    setParentCode(area.code);
    setLevel(area.level === "division" ? "district" : "upazila");
    setSearch("");
    setSearchInput("");
    setStatus("");
    setPage(1);
    setLoading(true);
    setError("");
    setNotice("");
  }

  function goBackToAll() {
    setParentCode("");
    setLevel("");
    setPage(1);
    setLoading(true);
    setError("");
    setNotice("");
  }

  function openEdit(area: GeographyArea) {
    setEditingArea(area);
    setForm({
      local: area.name.local,
      en: area.name.en,
      sortOrder: String(area.sortOrder),
      isActive: area.isActive,
    });
    setError("");
    setNotice("");
  }

  function closeEdit() {
    if (saving) return;
    setEditingArea(null);
    setForm(emptyForm);
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!editingArea || saving) return;

    const local = form.local.trim();
    const en = form.en.trim();
    const sortOrder = Number(form.sortOrder);

    if (!local || !en) {
      setError("Both local and English names are required.");
      return;
    }

    if (
      !Number.isSafeInteger(sortOrder) ||
      sortOrder < 0 ||
      sortOrder > 1_000_000
    ) {
      setError("Sort order must be a valid non-negative integer.");
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch(
        `/api/admin/geography/${encodeURIComponent(editingArea.code)}`,
        {
          method: "PATCH",
          credentials: "same-origin",
          cache: "no-store",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            name: { local, en },
            sortOrder,
            isActive: form.isActive,
          }),
        },
      );

      if (response.status === 401) {
        window.location.replace(
          `/session/refresh?returnTo=${encodeURIComponent("/geography")}`,
        );
        return;
      }

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          getErrorMessage(result, "Unable to update geography area."),
        );
      }

      setEditingArea(null);
      setForm(emptyForm);
      setNotice(`${en} updated successfully.`);
      setLoading(true);
      setRefreshKey((current) => current + 1);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update geography area.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#85857e]">
            Store configuration
          </p>
          <h1 className="mt-3 text-3xl font-bold tracking-tighter sm:text-4xl">
            Geography Management
          </h1>
          <p className="mt-3 max-w-xl text-sm font-medium leading-6 text-[#77776f]">
            Manage Bangladesh administrative areas, names, hierarchy and
            availability.
          </p>
        </div>

        <button
          type="button"
          onClick={refresh}
          disabled={loading}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[#e5e5e0] bg-white px-5 text-xs font-bold hover:bg-[#f7f7f5] disabled:opacity-50"
        >
          <LuRefreshCw size={15} />
          Refresh
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[#e5e5e0] bg-white p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-[#77776f]">
              Records shown
            </p>
            <LuGlobe size={18} className="text-[#85857e]" />
          </div>
          <p className="mt-3 text-2xl font-bold tabular-nums">
            {loading ? "—" : pagination.total}
          </p>
        </div>

        <div className="rounded-xl border border-[#e5e5e0] bg-white p-5">
          <p className="text-xs font-semibold text-[#77776f]">Current level</p>
          <p className="mt-3 text-lg font-bold">
            {level ? levelLabels[level as GeographyLevel] : "All levels"}
          </p>
        </div>

        <div className="rounded-xl border border-[#e5e5e0] bg-white p-5">
          <p className="text-xs font-semibold text-[#77776f]">Current parent</p>
          <p className="mt-3 truncate text-lg font-bold">
            {parentCode || "All areas"}
          </p>
        </div>
      </div>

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
            onClick={refresh}
            className="flex shrink-0 items-center gap-2 text-xs font-bold"
          >
            <LuRefreshCw size={14} />
            Retry
          </button>
        </div>
      )}

      {editingArea && (
        <section className="rounded-2xl border border-[#e5e5e0] bg-white p-5 sm:p-7">
          <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#85857e]">
                {levelLabels[editingArea.level]} · {editingArea.code}
              </p>
              <h2 className="mt-2 text-lg font-bold">Edit geography area</h2>
              <p className="mt-1 text-xs text-[#85857e]">
                The geography code and hierarchy cannot be changed here.
              </p>
            </div>

            <button
              type="button"
              onClick={closeEdit}
              disabled={saving}
              className="h-9 rounded-lg border border-[#e5e5e0] px-4 text-xs font-bold hover:bg-[#f7f7f5] disabled:opacity-50"
            >
              Close
            </button>
          </div>

          <form onSubmit={handleSave} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="geography-local"
                  className="mb-2 block text-xs font-bold"
                >
                  Local name
                </label>
                <input
                  id="geography-local"
                  required
                  maxLength={150}
                  value={form.local}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      local: event.target.value,
                    }))
                  }
                  className="h-11 w-full rounded-lg border border-[#e5e5e0] px-3 text-sm outline-none focus:border-[#777]"
                />
              </div>

              <div>
                <label
                  htmlFor="geography-en"
                  className="mb-2 block text-xs font-bold"
                >
                  English name
                </label>
                <input
                  id="geography-en"
                  required
                  maxLength={150}
                  value={form.en}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      en: event.target.value,
                    }))
                  }
                  className="h-11 w-full rounded-lg border border-[#e5e5e0] px-3 text-sm outline-none focus:border-[#777]"
                />
              </div>
            </div>

            <div className="max-w-xs">
              <label
                htmlFor="geography-sort"
                className="mb-2 block text-xs font-bold"
              >
                Sort order
              </label>
              <input
                id="geography-sort"
                type="number"
                min={0}
                max={1_000_000}
                step={1}
                required
                value={form.sortOrder}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    sortOrder: event.target.value,
                  }))
                }
                className="h-11 w-full rounded-lg border border-[#e5e5e0] px-3 text-sm outline-none focus:border-[#777]"
              />
            </div>

            <label className="flex items-center gap-3 text-sm font-semibold">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    isActive: event.target.checked,
                  }))
                }
                className="size-4 accent-[#171717]"
              />
              Geography area is active
            </label>

            <div className="flex flex-wrap gap-3 border-t border-[#eeeeea] pt-5">
              <button
                type="submit"
                disabled={saving}
                className="h-11 rounded-lg bg-[#171717] px-6 text-xs font-bold text-white hover:bg-[#363636] disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save changes"}
              </button>

              <button
                type="button"
                onClick={closeEdit}
                disabled={saving}
                className="h-11 rounded-lg border border-[#e5e5e0] px-6 text-xs font-bold hover:bg-[#f7f7f5] disabled:opacity-50"
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="space-y-4 rounded-2xl border border-[#e5e5e0] bg-white p-4 sm:p-5 md:p-8">
        <form
          onSubmit={handleSearch}
          className="flex flex-col items-center gap-3 lg:flex-row"
        >
          <div className="flex min-w-0 flex-1 gap-2">
            <div className="relative min-w-0 flex-1">
              <LuSearch
                aria-hidden="true"
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#85857e]"
                size={16}
              />
              <input
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                maxLength={100}
                placeholder="Search area name or code..."
                className="h-11 w-full rounded-lg border border-[#e5e5e0] pl-10 pr-3 text-sm outline-none focus:border-[#777]"
              />
            </div>

            <button
              type="submit"
              className="h-11 rounded-lg bg-[#171717] px-5 text-xs font-bold text-white"
            >
              Search
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:w-142.5">
            <CustomSelect
              label=""
              value={level}
              onChange={(value) => handleFilterChange("level", value)}
              options={levelOptions}
              placeholder="All levels"
            />

            <CustomSelect
              label=""
              value={status}
              onChange={(value) => handleFilterChange("status", value)}
              options={statusOptions}
              placeholder="All statuses"
            />

            <CustomSelect
              label=""
              value={sort}
              onChange={(value) => handleFilterChange("sort", value)}
              options={sortOptions}
              placeholder="Sort"
            />
          </div>
        </form>

        {parentCode && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eeeeea] pb-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#77776f]">
              <LuMapPin size={15} />
              Browsing children of {parentCode}
            </div>

            <button
              type="button"
              onClick={goBackToAll}
              className="inline-flex items-center gap-2 text-xs font-bold text-[#333] hover:underline"
            >
              <LuArrowLeft size={14} />
              Back to all areas
            </button>
          </div>
        )}

        <div className="flex items-center justify-between border-b border-[#eeeeea] pb-4">
          <div>
            <h2 className="text-sm font-bold">Geography records</h2>
            <p className="mt-1 text-[11px] text-[#85857e]">
              {loading ? "Loading..." : `${pagination.total} matching records`}
            </p>
          </div>
          <LuGlobe size={19} className="text-[#85857e]" />
        </div>

        {loading ? (
          <div className="flex min-h-48 items-center justify-center text-xs font-semibold text-[#85857e]">
            Loading geography records...
          </div>
        ) : areas.length === 0 ? (
          <div className="flex min-h-48 flex-col items-center justify-center text-center">
            <LuGlobe size={28} className="text-[#aaa]" />
            <p className="mt-3 text-sm font-bold">No geography records found</p>
            <p className="mt-1 text-xs text-[#85857e]">
              Try changing your search or filters.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#eeeeea]">
            {areas.map((area) => (
              <article
                key={area.code}
                className="flex flex-col gap-4 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold">{area.name.en}</h3>
                    <span className="rounded-full bg-[#f1f1ee] px-2.5 py-1 text-[9px] font-bold text-[#77776f]">
                      {levelLabels[area.level]}
                    </span>
                  </div>

                  <p className="mt-1 text-sm font-medium text-[#555550]">
                    {area.name.local}
                  </p>

                  <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10px] font-semibold text-[#85857e]">
                    <span>Code: {area.code}</span>
                    <span>Sort: {area.sortOrder}</span>
                    <span>
                      Source:{" "}
                      {area.source === "open_admin_data"
                        ? "Open Admin Data"
                        : "Admin"}
                    </span>
                    {area.parentCode && <span>Parent: {area.parentCode}</span>}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                  <span
                    className={`rounded-full px-3 py-1 text-[10px] font-bold ${
                      area.isActive
                        ? "bg-green-50 text-green-700"
                        : "bg-[#f1f1ee] text-[#77776f]"
                    }`}
                  >
                    {area.isActive ? "Active" : "Inactive"}
                  </span>

                  {(area.level === "division" || area.level === "district") && (
                    <button
                      type="button"
                      onClick={() => openChildren(area)}
                      disabled={editingArea !== null}
                      className="h-9 rounded-lg border border-[#e5e5e0] px-3 text-xs font-bold hover:bg-[#f7f7f5] disabled:opacity-40"
                    >
                      View children
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => openEdit(area)}
                    disabled={editingArea !== null}
                    className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#e5e5e0] px-3 text-xs font-bold hover:bg-[#f7f7f5] disabled:opacity-40"
                  >
                    <LuPencil size={14} />
                    Edit
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        {!loading && pagination.total > 0 && (
          <div className="flex flex-col gap-3 border-t border-[#eeeeea] pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[11px] font-semibold text-[#85857e]">
              Page {pagination.page} of {Math.max(1, pagination.totalPages)}
              {" · "}
              {pagination.total} total
            </p>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!pagination.hasPreviousPage || loading}
                onClick={() => {
                  setLoading(true);
                  setPage((current) => current - 1);
                }}
                aria-label="Previous page"
                className="flex size-9 items-center justify-center rounded-lg border border-[#e5e5e0] disabled:opacity-30"
              >
                <LuChevronLeft size={17} />
              </button>

              <button
                type="button"
                disabled={!pagination.hasNextPage || loading}
                onClick={() => {
                  setLoading(true);
                  setPage((current) => current + 1);
                }}
                aria-label="Next page"
                className="flex size-9 items-center justify-center rounded-lg border border-[#e5e5e0] disabled:opacity-30"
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
