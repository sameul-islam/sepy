"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  LuArrowLeft,
  LuCheck,
  LuChevronDown,
  LuChevronRight,
  LuCirclePlus,
  LuGlobe,
  LuLoaderCircle,
  LuMapPin,
  LuPencil,
  LuRefreshCw,
  LuSearch,
  LuTruck,
  LuX,
} from "react-icons/lu";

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
  isActive: boolean;
  sortOrder: number;
};

type ShippingCoverage = {
  areaCode: string;
  areaType: "upazila" | "city_corporation" | "metro_thana";
};

type ShippingRate = {
  baseWeightGrams: number;
  additionalWeightStepGrams: number;
  customerBaseCharge: number;
  customerAdditionalWeightCharge: number;
  courierBaseCost: number;
  courierAdditionalWeightCost: number;
};

type ShippingZone = {
  _id: string;
  name: string;
  slug: string;
  description: string;
  coverage: ShippingCoverage[];
  rate: ShippingRate;
  isActive: boolean;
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

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

type ZoneForm = {
  name: string;
  slug: string;
  description: string;
  coverage: ShippingCoverage[];
  rate: ShippingRate;
  isActive: boolean;
};

const EMPTY_RATE: ShippingRate = {
  baseWeightGrams: 1000,
  additionalWeightStepGrams: 1000,
  customerBaseCharge: 0,
  customerAdditionalWeightCharge: 0,
  courierBaseCost: 0,
  courierAdditionalWeightCost: 0,
};

const EMPTY_FORM: ZoneForm = {
  name: "",
  slug: "",
  description: "",
  coverage: [],
  rate: EMPTY_RATE,
  isActive: false,
};

const INPUT_CLASS =
  "h-11 w-full rounded-lg border border-[#e5e5e0] bg-white px-3 text-sm font-medium outline-none transition-colors focus:border-[#777] disabled:bg-[#f7f7f5]";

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

async function readResponse<T>(response: Response): Promise<T> {
  let result: ApiResponse<T>;

  try {
    result = (await response.json()) as ApiResponse<T>;
  } catch {
    throw new Error("Unable to read server response.");
  }

  if (response.status === 401) {
    window.location.replace(
      `/session/refresh?returnTo=${encodeURIComponent("/shipping-zones")}`,
    );
    throw new Error("Authentication required.");
  }

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Shipping zone request failed.");
  }

  return result.data;
}

function Toggle({
  checked,
  onChange,
  disabled = false,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-50 ${
        checked ? "bg-[#242424]" : "bg-[#d8d8d2]"
      }`}
    >
      <span
        className={`size-4 rounded-full bg-white shadow-sm transition-transform ${
          checked ? "translate-x-6" : "translate-x-1"
        }`}
      />
    </button>
  );
}

function Field({
  label,
  description,
  children,
}: {
  label: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <label className="mb-2 block text-xs font-bold text-[#343432]">
        {label}
      </label>
      {children}
      {description && (
        <p className="mt-2 text-[11px] leading-5 text-[#85857e]">
          {description}
        </p>
      )}
    </div>
  );
}

function numberValue(value: string) {
  return value === "" ? 0 : Number(value);
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export default function ShippingZonesPage() {
  const [zones, setZones] = useState<ShippingZone[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
    hasNextPage: false,
    hasPreviousPage: false,
  });

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");

  const [areas, setAreas] = useState<GeographyArea[]>([]);
  const [areasLoading, setAreasLoading] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<ZoneForm>(EMPTY_FORM);

  const [selectedDivision, setSelectedDivision] = useState("");
  const [selectedDistrict, setSelectedDistrict] = useState("");
  const [areaSearch, setAreaSearch] = useState("");

  const loadZones = useCallback(async () => {
    const params = new URLSearchParams({
      page: String(pagination.page),
      limit: "20",
      sort: "name-asc",
    });

    if (search) params.set("search", search);
    if (status) params.set("isActive", status);

    const response = await fetch(`/api/admin/shipping-zones?${params}`, {
      credentials: "same-origin",
      cache: "no-store",
      headers: { Accept: "application/json" },
    });

    const data = await readResponse<{
      zones: ShippingZone[];
      pagination: Pagination;
    }>(response);

    setZones(data.zones);
    setPagination(data.pagination);
  }, [pagination.page, search, status]);

  const loadAreas = useCallback(async () => {
    setAreasLoading(true);

    try {
      const levels: GeographyLevel[] = [
        "division",
        "district",
        "upazila",
        "city_corporation",
        "metro_thana",
      ];

      const records = await Promise.all(
        levels.map(async (level) => {
          const firstParams = new URLSearchParams({
            level,
            page: "1",
            limit: "100",
            sort: "sort-order",
          });

          const firstResponse = await fetch(
            `/api/admin/geography?${firstParams}`,
            { cache: "no-store" },
          );

          const firstData = await readResponse<{
            areas: GeographyArea[];
            pagination: Pagination;
          }>(firstResponse);

          const allAreas = [...firstData.areas];

          for (
            let page = 2;
            page <= firstData.pagination.totalPages;
            page += 1
          ) {
            const params = new URLSearchParams({
              level,
              page: String(page),
              limit: "100",
              sort: "sort-order",
            });

            const response = await fetch(`/api/admin/geography?${params}`, {
              cache: "no-store",
            });

            const data = await readResponse<{
              areas: GeographyArea[];
              pagination: Pagination;
            }>(response);

            allAreas.push(...data.areas);
          }

          return allAreas;
        }),
      );

      setAreas(records.flat());
    } finally {
      setAreasLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    Promise.all([loadZones(), loadAreas()])
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load shipping zone data.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [loadZones, loadAreas, refreshKey]);

  const divisions = useMemo(
    () =>
      areas
        .filter((area) => area.level === "division" && area.isActive)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [areas],
  );

  const districts = useMemo(
    () =>
      areas
        .filter(
          (area) =>
            area.level === "district" &&
            area.parentCode === selectedDivision &&
            area.isActive,
        )
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [areas, selectedDivision],
  );

  const selectableAreas = useMemo(
    () =>
      areas
        .filter(
          (area) =>
            area.parentCode === selectedDistrict &&
            area.isActive &&
            ["upazila", "city_corporation", "metro_thana"].includes(area.level),
        )
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [areas, selectedDistrict],
  );

  const selectedAreaMap = useMemo(
    () => new Map(areas.map((area) => [area.code, area])),
    [areas],
  );

  const visibleAreas = useMemo(() => {
    const query = areaSearch.trim().toLowerCase();

    if (!query) return selectableAreas;

    return selectableAreas.filter(
      (area) =>
        area.name.en.toLowerCase().includes(query) ||
        area.name.local.toLowerCase().includes(query) ||
        area.code.toLowerCase().includes(query),
    );
  }, [selectableAreas, areaSearch]);

  function refresh() {
    setLoading(true);
    setError("");
    setNotice("");
    setRefreshKey((current) => current + 1);
  }

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setSelectedDivision("");
    setSelectedDistrict("");
    setAreaSearch("");
    setFormOpen(true);
    setError("");
    setNotice("");
  }

  async function openEdit(zone: ShippingZone) {
    setSaving(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch(`/api/admin/shipping-zones/${zone._id}`, {
        cache: "no-store",
      });

      const data = await readResponse<ShippingZone>(response);

      setEditingId(data._id);
      setForm({
        name: data.name,
        slug: data.slug,
        description: data.description ?? "",
        coverage: data.coverage,
        rate: data.rate,
        isActive: data.isActive,
      });

      setSelectedDivision("");
      setSelectedDistrict("");
      setAreaSearch("");
      setFormOpen(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load shipping zone.",
      );
    } finally {
      setSaving(false);
    }
  }

  function closeForm() {
    if (saving) return;

    setFormOpen(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
    setSelectedDivision("");
    setSelectedDistrict("");
  }

  function updateRate(field: keyof ShippingRate, value: number) {
    setForm((current) => ({
      ...current,
      rate: {
        ...current.rate,
        [field]: value,
      },
    }));
  }

  function toggleArea(area: GeographyArea) {
    const exists = form.coverage.some((item) => item.areaCode === area.code);

    setForm((current) => ({
      ...current,
      coverage: exists
        ? current.coverage.filter((item) => item.areaCode !== area.code)
        : [
            ...current.coverage,
            {
              areaCode: area.code,
              areaType: area.level as ShippingCoverage["areaType"],
            },
          ],
    }));
  }

  function toggleAllVisibleAreas() {
    const visibleCodes = new Set(visibleAreas.map((area) => area.code));
    const selectedCodes = new Set(form.coverage.map((item) => item.areaCode));

    const allSelected = visibleAreas.every((area) =>
      selectedCodes.has(area.code),
    );

    setForm((current) => ({
      ...current,
      coverage: allSelected
        ? current.coverage.filter((item) => !visibleCodes.has(item.areaCode))
        : [
            ...current.coverage,
            ...visibleAreas
              .filter((area) => !selectedCodes.has(area.code))
              .map((area) => ({
                areaCode: area.code,
                areaType: area.level as ShippingCoverage["areaType"],
              })),
          ],
    }));
  }

  function removeCoverage(code: string) {
    setForm((current) => ({
      ...current,
      coverage: current.coverage.filter((item) => item.areaCode !== code),
    }));
  }

  async function saveZone(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (saving) return;

    if (!form.coverage.length) {
      setError("Select at least one delivery area.");
      return;
    }

    const numericValues = Object.values(form.rate);

    if (
      numericValues.some(
        (value) =>
          !Number.isSafeInteger(value) || value < 0 || value > 100_000_000,
      ) ||
      form.rate.baseWeightGrams < 1 ||
      form.rate.additionalWeightStepGrams < 1
    ) {
      setError(
        "Please enter valid non-negative rate values and positive weights.",
      );
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch(
        editingId
          ? `/api/admin/shipping-zones/${editingId}`
          : "/api/admin/shipping-zones",
        {
          method: editingId ? "PATCH" : "POST",
          credentials: "same-origin",
          cache: "no-store",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify(form),
        },
      );

      await readResponse<ShippingZone>(response);

      setFormOpen(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
      setNotice(
        editingId
          ? "Shipping zone updated successfully."
          : "Shipping zone created successfully.",
      );

      setLoading(true);
      setRefreshKey((current) => current + 1);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save shipping zone.",
      );
    } finally {
      setSaving(false);
    }
  }

  const selectedDivisionName = divisions.find(
    (item) => item.code === selectedDivision,
  )?.name.en;

  const selectedDistrictName = districts.find(
    (item) => item.code === selectedDistrict,
  )?.name.en;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#85857e]">
            Store configuration
          </p>
          <h1 className="mt-3 text-3xl font-bold tracking-tighter sm:text-4xl">
            Shipping Zones
          </h1>
          <p className="mt-3 max-w-xl text-sm font-medium leading-6 text-[#77776f]">
            Manage delivery coverage, customer charges and courier costs across
            Bangladesh.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={refresh}
            disabled={loading || saving}
            className="inline-flex h-11 items-center gap-2 rounded-lg border border-[#e5e5e0] bg-white px-4 text-xs font-bold hover:bg-[#f7f7f5] disabled:opacity-50"
          >
            <LuRefreshCw size={15} />
            Refresh
          </button>

          <button
            type="button"
            onClick={openCreate}
            disabled={loading || saving}
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#171717] px-5 text-xs font-bold text-white hover:bg-[#363636] disabled:opacity-50"
          >
            <LuCirclePlus size={16} />
            Create Zone
          </button>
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
            onClick={() => setError("")}
            className="text-xs font-bold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {formOpen && (
        <section className="space-y-7 rounded-2xl border border-[#e5e5e0] bg-white p-5 sm:p-7">
          <div className="flex flex-col gap-3 border-b border-[#eeeeea] pb-5 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#85857e]">
                {editingId ? "Update configuration" : "New configuration"}
              </p>
              <h2 className="mt-2 text-xl font-bold">
                {editingId ? "Edit Shipping Zone" : "Create Shipping Zone"}
              </h2>
              <p className="mt-1 text-xs leading-5 text-[#85857e]">
                Configure coverage and both customer-facing and courier costs.
              </p>
            </div>

            <button
              type="button"
              onClick={closeForm}
              disabled={saving}
              aria-label="Close form"
              className="flex size-9 items-center justify-center rounded-lg border border-[#e5e5e0] hover:bg-[#f7f7f5]"
            >
              <LuX size={17} />
            </button>
          </div>

          <form onSubmit={saveZone} className="space-y-8">
            <section className="space-y-4">
              <h3 className="text-sm font-bold">Zone information</h3>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Zone name">
                  <input
                    required
                    minLength={2}
                    maxLength={100}
                    value={form.name}
                    onChange={(event) => {
                      const name = event.target.value;

                      setForm((current) => ({
                        ...current,
                        name,
                        slug: editingId ? current.slug : slugify(name),
                      }));
                    }}
                    placeholder="e.g. Dhaka Zone"
                    className={INPUT_CLASS}
                  />
                </Field>

                <Field label="Unique slug">
                  <input
                    required
                    minLength={2}
                    maxLength={120}
                    pattern="[a-z0-9]+(-[a-z0-9]+)*"
                    value={form.slug}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        slug: event.target.value.toLowerCase(),
                      }))
                    }
                    placeholder="e.g. dhaka-zone"
                    className={INPUT_CLASS}
                  />
                </Field>
              </div>

              <Field label="Description">
                <textarea
                  rows={2}
                  maxLength={500}
                  value={form.description}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                  className="w-full rounded-lg border border-[#e5e5e0] bg-white px-3 py-3 text-sm outline-none focus:border-[#777]"
                  placeholder="Optional internal description"
                />
              </Field>
            </section>

            <section className="space-y-4 border-t border-[#eeeeea] pt-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold">Delivery coverage</h3>
                  <p className="mt-1 text-xs leading-5 text-[#85857e]">
                    Select active areas from the administrative hierarchy.
                  </p>
                </div>

                <span className="rounded-lg bg-[#f4f4f1] px-3 py-2 text-xs font-bold tabular-nums">
                  {form.coverage.length} selected
                </span>
              </div>

              {areasLoading ? (
                <div className="flex min-h-32 items-center justify-center gap-2 text-xs font-semibold text-[#85857e]">
                  <LuLoaderCircle size={17} className="animate-spin" />
                  Loading Bangladesh geography...
                </div>
              ) : (
                <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.85fr)]">
                  <div className="space-y-4 rounded-xl border border-[#e5e5e0] p-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field label="Division">
                        <select
                          value={selectedDivision}
                          onChange={(event) => {
                            setSelectedDivision(event.target.value);
                            setSelectedDistrict("");
                            setAreaSearch("");
                          }}
                          className={INPUT_CLASS}
                        >
                          <option value="">Choose division</option>
                          {divisions.map((area) => (
                            <option key={area.code} value={area.code}>
                              {area.name.en}
                            </option>
                          ))}
                        </select>
                      </Field>

                      <Field label="District">
                        <select
                          value={selectedDistrict}
                          disabled={!selectedDivision}
                          onChange={(event) => {
                            setSelectedDistrict(event.target.value);
                            setAreaSearch("");
                          }}
                          className={INPUT_CLASS}
                        >
                          <option value="">Choose district</option>
                          {districts.map((area) => (
                            <option key={area.code} value={area.code}>
                              {area.name.en}
                            </option>
                          ))}
                        </select>
                      </Field>
                    </div>

                    {selectedDistrict && (
                      <>
                        <div className="flex items-center justify-between gap-3 border-t border-[#eeeeea] pt-4">
                          <div>
                            <p className="text-xs font-bold">
                              {selectedDistrictName}
                            </p>
                            <p className="mt-1 text-[11px] text-[#85857e]">
                              {selectableAreas.length} available areas
                            </p>
                          </div>

                          <button
                            type="button"
                            disabled={visibleAreas.length === 0}
                            onClick={toggleAllVisibleAreas}
                            className="text-[11px] font-bold underline disabled:opacity-40"
                          >
                            {visibleAreas.length > 0 &&
                            visibleAreas.every((area) =>
                              form.coverage.some(
                                (item) => item.areaCode === area.code,
                              ),
                            )
                              ? "Deselect visible"
                              : "Select visible"}
                          </button>
                        </div>

                        <div className="relative">
                          <LuSearch
                            size={15}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-[#85857e]"
                          />
                          <input
                            value={areaSearch}
                            onChange={(event) =>
                              setAreaSearch(event.target.value)
                            }
                            placeholder="Search area..."
                            className={`${INPUT_CLASS} pl-9`}
                          />
                        </div>

                        <div className="max-h-72 divide-y divide-[#eeeeea] overflow-y-auto">
                          {visibleAreas.length === 0 ? (
                            <p className="py-8 text-center text-xs text-[#85857e]">
                              No active areas found.
                            </p>
                          ) : (
                            visibleAreas.map((area) => {
                              const selected = form.coverage.some(
                                (item) => item.areaCode === area.code,
                              );

                              return (
                                <label
                                  key={area.code}
                                  className="flex cursor-pointer items-center gap-3 py-3"
                                >
                                  <input
                                    type="checkbox"
                                    checked={selected}
                                    onChange={() => toggleArea(area)}
                                    className="size-4 accent-[#171717]"
                                  />
                                  <span className="min-w-0 flex-1">
                                    <span className="block text-xs font-bold">
                                      {area.name.en}
                                    </span>
                                    <span className="mt-0.5 block text-[10px] text-[#85857e]">
                                      {area.name.local} · {area.code}
                                    </span>
                                  </span>
                                  {selected && <LuCheck size={16} />}
                                </label>
                              );
                            })
                          )}
                        </div>
                      </>
                    )}

                    {!selectedDistrict && (
                      <div className="flex min-h-28 items-center justify-center text-center text-xs text-[#85857e]">
                        Choose a division and district to view delivery areas.
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-[#e5e5e0] p-4">
                    <div className="flex items-center justify-between gap-3 border-b border-[#eeeeea] pb-3">
                      <div>
                        <h4 className="text-xs font-bold">Selected coverage</h4>
                        <p className="mt-1 text-[10px] text-[#85857e]">
                          {form.coverage.length} areas assigned
                        </p>
                      </div>
                      <LuMapPin size={17} className="text-[#85857e]" />
                    </div>

                    <div className="mt-3 max-h-80 space-y-2 overflow-y-auto">
                      {form.coverage.length === 0 ? (
                        <p className="py-8 text-center text-xs text-[#85857e]">
                          No areas selected yet.
                        </p>
                      ) : (
                        form.coverage.map((item) => {
                          const area = selectedAreaMap.get(item.areaCode);

                          return (
                            <div
                              key={item.areaCode}
                              className="flex items-center gap-2 rounded-lg bg-[#f7f7f5] px-3 py-2"
                            >
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-xs font-bold">
                                  {area?.name.en ?? item.areaCode}
                                </span>
                                <span className="text-[10px] text-[#85857e]">
                                  {area?.name.local ?? item.areaCode} ·{" "}
                                  {item.areaCode}
                                </span>
                              </span>
                              <button
                                type="button"
                                onClick={() => removeCoverage(item.areaCode)}
                                aria-label={`Remove ${area?.name.en ?? item.areaCode}`}
                                className="flex size-7 shrink-0 items-center justify-center rounded-md hover:bg-white"
                              >
                                <LuX size={14} />
                              </button>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>
              )}
            </section>

            <section className="space-y-5 border-t border-[#eeeeea] pt-7">
              <div>
                <h3 className="text-sm font-bold">
                  Weight-based shipping rates
                </h3>
                <p className="mt-1 text-xs leading-5 text-[#85857e]">
                  All amounts are in BDT. Customer charges and courier costs are
                  stored separately.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Base weight (grams)">
                  <input
                    type="number"
                    min="1"
                    step="1"
                    required
                    value={form.rate.baseWeightGrams}
                    onChange={(event) =>
                      updateRate(
                        "baseWeightGrams",
                        numberValue(event.target.value),
                      )
                    }
                    className={INPUT_CLASS}
                  />
                </Field>

                <Field label="Additional weight step (grams)">
                  <input
                    type="number"
                    min="1"
                    step="1"
                    required
                    value={form.rate.additionalWeightStepGrams}
                    onChange={(event) =>
                      updateRate(
                        "additionalWeightStepGrams",
                        numberValue(event.target.value),
                      )
                    }
                    className={INPUT_CLASS}
                  />
                </Field>
              </div>

              <div className="grid gap-5 lg:grid-cols-2">
                <div className="space-y-4 rounded-xl border border-[#e5e5e0] p-4 sm:p-5">
                  <div className="flex items-center gap-2">
                    <LuTruck size={17} />
                    <h4 className="text-sm font-bold">
                      Customer delivery charge
                    </h4>
                  </div>

                  <Field
                    label="Base delivery charge (BDT)"
                    description="Amount charged to the customer for the base weight."
                  >
                    <input
                      type="number"
                      min="0"
                      step="1"
                      required
                      value={form.rate.customerBaseCharge}
                      onChange={(event) =>
                        updateRate(
                          "customerBaseCharge",
                          numberValue(event.target.value),
                        )
                      }
                      className={INPUT_CLASS}
                    />
                  </Field>

                  <Field
                    label="Additional weight charge (BDT)"
                    description="Customer charge for each additional weight step."
                  >
                    <input
                      type="number"
                      min="0"
                      step="1"
                      required
                      value={form.rate.customerAdditionalWeightCharge}
                      onChange={(event) =>
                        updateRate(
                          "customerAdditionalWeightCharge",
                          numberValue(event.target.value),
                        )
                      }
                      className={INPUT_CLASS}
                    />
                  </Field>
                </div>

                <div className="space-y-4 rounded-xl border border-[#e5e5e0] p-4 sm:p-5">
                  <div className="flex items-center gap-2">
                    <LuGlobe size={17} />
                    <h4 className="text-sm font-bold">Courier actual cost</h4>
                  </div>

                  <Field
                    label="Base courier cost (BDT)"
                    description="Estimated courier expense for the base weight."
                  >
                    <input
                      type="number"
                      min="0"
                      step="1"
                      required
                      value={form.rate.courierBaseCost}
                      onChange={(event) =>
                        updateRate(
                          "courierBaseCost",
                          numberValue(event.target.value),
                        )
                      }
                      className={INPUT_CLASS}
                    />
                  </Field>

                  <Field
                    label="Additional weight courier cost (BDT)"
                    description="Additional courier expense for each weight step."
                  >
                    <input
                      type="number"
                      min="0"
                      step="1"
                      required
                      value={form.rate.courierAdditionalWeightCost}
                      onChange={(event) =>
                        updateRate(
                          "courierAdditionalWeightCost",
                          numberValue(event.target.value),
                        )
                      }
                      className={INPUT_CLASS}
                    />
                  </Field>
                </div>
              </div>
            </section>

            <section className="flex flex-col gap-3 border-t border-[#eeeeea] pt-6 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-bold">Zone availability</p>
                <p className="mt-1 text-[11px] text-[#85857e]">
                  Keep disabled until coverage and rates are verified.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-xs font-bold text-[#555550]">
                  {form.isActive ? "Active" : "Inactive"}
                </span>
                <Toggle
                  checked={form.isActive}
                  onChange={(value) =>
                    setForm((current) => ({
                      ...current,
                      isActive: value,
                    }))
                  }
                />
              </div>
            </section>

            <div className="flex flex-col-reverse gap-3 border-t border-[#eeeeea] pt-5 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={closeForm}
                disabled={saving}
                className="h-11 rounded-lg border border-[#e5e5e0] px-6 text-xs font-bold hover:bg-[#f7f7f5] disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={saving || areasLoading}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#171717] px-6 text-xs font-bold text-white hover:bg-[#363636] disabled:opacity-50"
              >
                {saving ? (
                  <LuLoaderCircle size={16} className="animate-spin" />
                ) : (
                  <LuCheck size={16} />
                )}
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Save Changes"
                    : "Create Shipping Zone"}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="space-y-4 rounded-2xl border border-[#e5e5e0] bg-white p-4 sm:p-6 md:p-8">
        <div className="flex flex-col gap-3 lg:flex-row">
          <form
            className="flex min-w-0 flex-1 gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              setPagination((current) => ({ ...current, page: 1 }));
              setSearch(searchInput.trim());
            }}
          >
            <div className="relative min-w-0 flex-1">
              <LuSearch
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#85857e]"
              />
              <input
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                maxLength={100}
                placeholder="Search shipping zones..."
                className={`${INPUT_CLASS} pl-10`}
              />
            </div>
            <button
              type="submit"
              className="h-11 rounded-lg bg-[#171717] px-5 text-xs font-bold text-white"
            >
              Search
            </button>
          </form>

          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPagination((current) => ({ ...current, page: 1 }));
            }}
            className={`${INPUT_CLASS} lg:max-w-48`}
          >
            <option value="">All statuses</option>
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </select>
        </div>

        <div className="flex items-center justify-between border-b border-[#eeeeea] pb-4">
          <div>
            <h2 className="text-sm font-bold">Shipping zones</h2>
            <p className="mt-1 text-[11px] text-[#85857e]">
              {loading ? "Loading..." : `${pagination.total} zones`}
            </p>
          </div>
          <LuMapPin size={19} className="text-[#85857e]" />
        </div>

        {loading ? (
          <div className="flex min-h-48 items-center justify-center gap-2 text-xs font-semibold text-[#85857e]">
            <LuLoaderCircle size={18} className="animate-spin" />
            Loading shipping zones...
          </div>
        ) : zones.length === 0 ? (
          <div className="flex min-h-48 flex-col items-center justify-center text-center">
            <LuTruck size={28} className="text-[#aaa]" />
            <p className="mt-3 text-sm font-bold">No shipping zones found</p>
            <p className="mt-1 text-xs text-[#85857e]">
              Create a zone to configure delivery coverage and rates.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#eeeeea]">
            {zones.map((zone) => (
              <article
                key={zone._id}
                className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold">{zone.name}</h3>
                    <span
                      className={`rounded-md px-2 py-1 text-[10px] font-bold ${
                        zone.isActive
                          ? "bg-green-50 text-green-700"
                          : "bg-[#f1f1ee] text-[#77776f]"
                      }`}
                    >
                      {zone.isActive ? "Active" : "Inactive"}
                    </span>
                  </div>

                  <p className="mt-1 text-xs text-[#85857e]">
                    {zone.slug} · {zone.coverage.length} delivery areas
                  </p>

                  <p className="mt-2 text-[11px] text-[#77776f]">
                    Customer base: ৳
                    {zone.rate.customerBaseCharge.toLocaleString("en-BD")}
                    {" · "}
                    Courier base: ৳
                    {zone.rate.courierBaseCost.toLocaleString("en-BD")}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => openEdit(zone)}
                  disabled={saving}
                  className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-[#e5e5e0] px-4 text-xs font-bold hover:bg-[#f7f7f5] disabled:opacity-50"
                >
                  <LuPencil size={14} />
                  Edit Zone
                </button>
              </article>
            ))}
          </div>
        )}

        {!loading && pagination.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-[#eeeeea] pt-4">
            <p className="text-[11px] text-[#85857e]">
              Page {pagination.page} of {pagination.totalPages}
            </p>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={!pagination.hasPreviousPage}
                onClick={() =>
                  setPagination((current) => ({
                    ...current,
                    page: current.page - 1,
                  }))
                }
                className="h-9 rounded-lg border border-[#e5e5e0] px-3 text-xs font-bold disabled:opacity-40"
              >
                Previous
              </button>

              <button
                type="button"
                disabled={!pagination.hasNextPage}
                onClick={() =>
                  setPagination((current) => ({
                    ...current,
                    page: current.page + 1,
                  }))
                }
                className="h-9 rounded-lg border border-[#e5e5e0] px-3 text-xs font-bold disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
