"use client";

import { useCallback, useEffect, useState } from "react";
import {
  LuArrowRight,
  LuCalendarClock,
  LuCheck,
  LuGift,
  LuLoaderCircle,
  LuRefreshCw,
  LuSave,
  LuSettings2,
  LuTruck,
} from "react-icons/lu";

type StoreSettings = {
  delivery: {
    enabled: boolean;
    freeShippingEnabled: boolean;
    freeShippingMinimumOrder: number | null;
  };
  welcomeOffer: {
    enabled: boolean;
    discountType: "percentage" | "fixed";
    discountValue: number;
    maximumDiscount: number | null;
    minimumOrderAmount: number;
    startsAt: string | null;
    endsAt: string | null;
  };
};

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
};

const DEFAULT_SETTINGS: StoreSettings = {
  delivery: {
    enabled: false,
    freeShippingEnabled: false,
    freeShippingMinimumOrder: null,
  },
  welcomeOffer: {
    enabled: false,
    discountType: "percentage",
    discountValue: 0,
    maximumDiscount: null,
    minimumOrderAmount: 0,
    startsAt: null,
    endsAt: null,
  },
};

function formatDateInput(value: string | null) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);

  return local.toISOString().slice(0, 16);
}

function toISODate(value: string) {
  if (!value) return null;

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function readSettings(data: unknown): StoreSettings {
  if (
    typeof data !== "object" ||
    data === null ||
    !("delivery" in data) ||
    !("welcomeOffer" in data)
  ) {
    throw new Error("Invalid store settings data.");
  }

  const settings = data as StoreSettings;

  return {
    delivery: {
      enabled: settings.delivery.enabled,
      freeShippingEnabled: settings.delivery.freeShippingEnabled,
      freeShippingMinimumOrder: settings.delivery.freeShippingMinimumOrder,
    },
    welcomeOffer: {
      enabled: settings.welcomeOffer.enabled,
      discountType: settings.welcomeOffer.discountType,
      discountValue: settings.welcomeOffer.discountValue,
      maximumDiscount: settings.welcomeOffer.maximumDiscount,
      minimumOrderAmount: settings.welcomeOffer.minimumOrderAmount,
      startsAt: settings.welcomeOffer.startsAt,
      endsAt: settings.welcomeOffer.endsAt,
    },
  };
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
      `/session/refresh?returnTo=${encodeURIComponent("/store-settings")}`,
    );

    throw new Error("Authentication required.");
  }

  if (!response.ok || !result.success) {
    throw new Error(result.message || "Store settings request failed.");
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
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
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

const inputClass =
  "h-11 w-full rounded-lg border border-[#e5e5e0] bg-white px-3 text-sm font-medium outline-none transition-colors focus:border-[#777] disabled:bg-[#f7f7f5] disabled:text-[#999]";

export default function StoreSettingsPage() {
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [hasLoaded, setHasLoaded] = useState(false);

  const loadSettings = useCallback(async () => {
    const response = await fetch("/api/admin/store-settings", {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
      headers: { Accept: "application/json" },
    });

    const data = await readResponse<unknown>(response);

    setSettings(readSettings(data));
    setHasLoaded(true);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const timer = window.setTimeout(() => {
      loadSettings()
        .catch((err: unknown) => {
          if (!cancelled) {
            setError(
              err instanceof Error
                ? err.message
                : "Unable to load store settings.",
            );
          }
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [loadSettings]);

  function updateDelivery(
    field: keyof StoreSettings["delivery"],
    value: boolean | number | null,
  ) {
    setSettings((current) => ({
      ...current,
      delivery: {
        ...current.delivery,
        [field]: value,
      },
    }));

    setNotice("");
  }

  function updateWelcomeOffer(
    field: keyof StoreSettings["welcomeOffer"],
    value: boolean | number | string | null,
  ) {
    setSettings((current) => ({
      ...current,
      welcomeOffer: {
        ...current.welcomeOffer,
        [field]: value,
      },
    }));

    setNotice("");
  }

  async function saveSettings(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (saving || !hasLoaded) return;

    setSaving(true);
    setError("");
    setNotice("");

    const payload = {
      delivery: settings.delivery,
      welcomeOffer: {
        ...settings.welcomeOffer,
        startsAt: toISODate(settings.welcomeOffer.startsAt ?? ""),
        endsAt: toISODate(settings.welcomeOffer.endsAt ?? ""),
      },
    };

    try {
      const response = await fetch("/api/admin/store-settings", {
        method: "PUT",
        credentials: "same-origin",
        cache: "no-store",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await readResponse<unknown>(response);

      setSettings(readSettings(data));
      setNotice("Store settings saved successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save store settings.",
      );
    } finally {
      setSaving(false);
    }
  }

  const offer = settings.welcomeOffer;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#85857e]">
            Business management
          </p>

          <h1 className="mt-3 text-3xl font-bold tracking-tighter sm:text-4xl">
            Store Settings
          </h1>

          <p className="mt-3 max-w-xl text-sm font-medium leading-6 text-[#77776f]">
            Manage delivery availability, shipping incentives and customer
            welcome offers.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setLoading(true);
            setError("");
            setNotice("");

            loadSettings()
              .catch((err: unknown) => {
                setError(
                  err instanceof Error
                    ? err.message
                    : "Unable to refresh settings.",
                );
              })
              .finally(() => setLoading(false));
          }}
          disabled={loading || saving}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#e5e5e0] bg-white px-4 text-xs font-bold hover:bg-[#f7f7f5] disabled:opacity-50"
        >
          <LuRefreshCw size={15} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      {notice && (
        <div
          role="status"
          className="flex items-center gap-3 border border-green-200 bg-green-50 px-4 py-3 text-sm font-semibold text-green-800"
        >
          <LuCheck size={17} />
          {notice}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700 sm:flex-row sm:items-center sm:justify-between"
        >
          <p>{error}</p>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setError("");

              loadSettings()
                .catch((err: unknown) => {
                  setError(
                    err instanceof Error
                      ? err.message
                      : "Unable to load settings.",
                  );
                })
                .finally(() => setLoading(false));
            }}
            className="shrink-0 text-xs font-bold underline"
          >
            Try again
          </button>
        </div>
      )}

      {loading ? (
        <div className="flex min-h-72 items-center justify-center gap-3 text-sm font-semibold text-[#85857e]">
          <LuLoaderCircle className="animate-spin" size={20} />
          Loading store settings...
        </div>
      ) : (
        <form onSubmit={saveSettings} className="space-y-6">
          {/* Delivery */}
          <section className="rounded-2xl border border-[#e5e5e0] bg-white p-5 sm:p-7">
            <div className="flex flex-col gap-4 border-b border-[#eeeeea] pb-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#f4f4f1]">
                  <LuTruck size={20} />
                </div>

                <div>
                  <h2 className="text-base font-bold">Delivery Settings</h2>
                  <p className="mt-1 text-xs leading-5 text-[#85857e]">
                    Control delivery availability across Bangladesh.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-xs font-bold text-[#555550]">
                  {settings.delivery.enabled ? "Enabled" : "Disabled"}
                </span>

                <Toggle
                  checked={settings.delivery.enabled}
                  onChange={(value) => updateDelivery("enabled", value)}
                />
              </div>
            </div>

            <div className="mt-6 rounded-xl border border-[#eeeeea] p-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-sm font-bold">Free Shipping</h3>
                  <p className="mt-1 text-xs leading-5 text-[#85857e]">
                    Offer free shipping when the qualifying order reaches a
                    minimum amount.
                  </p>
                </div>

                <Toggle
                  checked={settings.delivery.freeShippingEnabled}
                  disabled={!settings.delivery.enabled}
                  onChange={(value) =>
                    updateDelivery("freeShippingEnabled", value)
                  }
                />
              </div>

              <div className="mt-5 max-w-sm">
                <Field
                  label="Minimum order amount (BDT)"
                  description="The order must meet this amount before free shipping can apply."
                >
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required={settings.delivery.freeShippingEnabled}
                    disabled={
                      !settings.delivery.enabled ||
                      !settings.delivery.freeShippingEnabled
                    }
                    value={settings.delivery.freeShippingMinimumOrder ?? ""}
                    onChange={(event) =>
                      updateDelivery(
                        "freeShippingMinimumOrder",
                        event.target.value === ""
                          ? null
                          : Number(event.target.value),
                      )
                    }
                    className={inputClass}
                    placeholder="Enter minimum amount"
                  />
                </Field>
              </div>

              {!settings.delivery.enabled && (
                <p className="mt-4 text-[11px] font-medium text-[#85857e]">
                  Enable delivery before configuring free shipping.
                </p>
              )}
            </div>
          </section>

          {/* Welcome offer */}
          <section className="rounded-2xl border border-[#e5e5e0] bg-white p-5 sm:p-7">
            <div className="flex flex-col gap-4 border-b border-[#eeeeea] pb-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#f4f4f1]">
                  <LuGift size={20} />
                </div>

                <div>
                  <h2 className="text-base font-bold">Welcome Offer</h2>
                  <p className="mt-1 text-xs leading-5 text-[#85857e]">
                    Configure an incentive for a registered customer's first
                    qualifying successful order.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-xs font-bold text-[#555550]">
                  {offer.enabled ? "Enabled" : "Disabled"}
                </span>

                <Toggle
                  checked={offer.enabled}
                  onChange={(value) => updateWelcomeOffer("enabled", value)}
                />
              </div>
            </div>

            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <Field
                label="Discount type"
                description="Choose whether the welcome offer uses a percentage or fixed discount."
              >
                <select
                  value={offer.discountType}
                  onChange={(event) =>
                    updateWelcomeOffer("discountType", event.target.value)
                  }
                  className={inputClass}
                >
                  <option value="percentage">Percentage discount</option>
                  <option value="fixed">Fixed amount discount</option>
                </select>
              </Field>

              <Field
                label={
                  offer.discountType === "percentage"
                    ? "Discount percentage (%)"
                    : "Discount amount (BDT)"
                }
              >
                <input
                  type="number"
                  min="0"
                  max={offer.discountType === "percentage" ? "100" : undefined}
                  step="0.01"
                  required={offer.enabled}
                  disabled={!offer.enabled}
                  value={offer.discountValue}
                  onChange={(event) =>
                    updateWelcomeOffer(
                      "discountValue",
                      Number(event.target.value),
                    )
                  }
                  className={inputClass}
                />
              </Field>

              <Field
                label="Maximum discount cap (BDT)"
                description="Required for an active percentage offer. Limits the maximum discount cost per order."
              >
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  required={
                    offer.enabled && offer.discountType === "percentage"
                  }
                  disabled={
                    !offer.enabled || offer.discountType !== "percentage"
                  }
                  value={offer.maximumDiscount ?? ""}
                  onChange={(event) =>
                    updateWelcomeOffer(
                      "maximumDiscount",
                      event.target.value === ""
                        ? null
                        : Number(event.target.value),
                    )
                  }
                  className={inputClass}
                  placeholder="Enter discount cap"
                />
              </Field>

              <Field
                label="Minimum order amount (BDT)"
                description="The customer must reach this order value to qualify."
              >
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  disabled={!offer.enabled}
                  value={offer.minimumOrderAmount}
                  onChange={(event) =>
                    updateWelcomeOffer(
                      "minimumOrderAmount",
                      Number(event.target.value),
                    )
                  }
                  className={inputClass}
                />
              </Field>
            </div>

            <div className="mt-7 border-t border-[#eeeeea] pt-6">
              <div className="mb-5 flex items-center gap-2">
                <LuCalendarClock size={17} />
                <h3 className="text-sm font-bold">Offer Schedule</h3>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <Field
                  label="Start date and time"
                  description="Leave empty to allow the offer to start immediately after activation."
                >
                  <input
                    type="datetime-local"
                    disabled={!offer.enabled}
                    value={formatDateInput(offer.startsAt)}
                    onChange={(event) =>
                      updateWelcomeOffer(
                        "startsAt",
                        event.target.value
                          ? new Date(event.target.value).toISOString()
                          : null,
                      )
                    }
                    className={inputClass}
                  />
                </Field>

                <Field
                  label="End date and time"
                  description="Leave empty if the offer has no scheduled end date."
                >
                  <input
                    type="datetime-local"
                    disabled={!offer.enabled}
                    value={formatDateInput(offer.endsAt)}
                    onChange={(event) =>
                      updateWelcomeOffer(
                        "endsAt",
                        event.target.value
                          ? new Date(event.target.value).toISOString()
                          : null,
                      )
                    }
                    className={inputClass}
                  />
                </Field>
              </div>
            </div>

            <div className="mt-6 rounded-xl bg-[#f7f7f5] p-4">
              <p className="text-xs font-bold">Offer eligibility</p>
              <ul className="mt-2 space-y-2 text-[11px] leading-5 text-[#77776f]">
                <li>• Registered customers only.</li>
                <li>• First qualifying successful order only.</li>
                <li>• Guest checkout is not eligible.</li>
                <li>• Minimum order and discount cap rules apply.</li>
              </ul>
            </div>
          </section>

          {/* Save */}
          <div className="flex flex-col-reverse gap-3 border-t border-[#e5e5e0] pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[11px] leading-5 text-[#85857e]">
              Changes are saved to the store configuration.
            </p>

            <button
              type="submit"
              disabled={saving || !hasLoaded}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#171717] px-6 text-xs font-bold text-white transition-colors hover:bg-[#363636] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? (
                <LuLoaderCircle className="animate-spin" size={16} />
              ) : (
                <LuSave size={16} />
              )}
              {saving ? "Saving settings..." : "Save Settings"}
              {!saving && <LuArrowRight size={15} />}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
