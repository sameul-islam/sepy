"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  LuArrowLeft,
  LuRefreshCw,
  LuUserRound,
  LuMapPin,
  LuPackage,
  LuCreditCard,
  LuPhone,
  LuClock3,
  LuShieldCheck,
  LuTruck,
  LuReceipt,
  LuActivity,
  LuCopy,
} from "react-icons/lu";
import Image from "next/image";

type OrderStatus =
  | "placed"
  | "confirmed"
  | "processing"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "returned";

type VerificationStatus = "pending" | "verified" | "failed";

type PaymentStatus =
  | "pending"
  | "paid"
  | "failed"
  | "partially_refunded"
  | "refunded";

type Order = {
  _id: string;
  orderNumber: string;
  customer: {
    type: "guest" | "registered";
    customerId?: string | null;
    name: string;
    phone: string;
    email?: string | null;
  };
  items: {
    productId: string;
    variantId: string;
    sku: string;
    productName: string;
    size?: string | null;
    color?: string | null;
    imageUrl?: string | null;
    quantity: number;
    unitPrice: number;
    unitCostPrice: number;
    lineSubtotal: number;
    lineCostTotal: number;
  }[];
  shippingAddress: {
    recipientName: string;
    phone: string;
    divisionId: string;
    divisionName: string;
    districtId: string;
    districtName: string;
    upazilaId: string;
    upazilaName: string;
    streetAddress: string;
    deliveryNote?: string | null;
  };
  verification: {
    status: VerificationStatus;
    method?: string | null;
    verifiedAt?: string | null;
    verifiedBy?: string | null;
  };
  currency: "BDT";
  totals: {
    subtotal: number;
    itemDiscountTotal: number;
    deliveryCharge: number;
    courierCost: number;
    shippingDiscount: number;
    discountTotal: number;
    grandTotal: number;
    totalCost: number;
  };
  appliedPromotions: {
    promotionId?: string | null;
    code?: string | null;
    name: string;
    benefitType: string;
    discountAmount: number;
    details?: unknown;
  }[];
  payment: {
    method: "cod" | "online";
    status: PaymentStatus;
    paidAt?: string | null;
    transactionReference?: string | null;
  };
  status: OrderStatus;
  fulfillmentStatus:
    | "unfulfilled"
    | "processing"
    | "packed"
    | "shipped"
    | "delivered"
    | "returned";
  stockReservedUntil: string;
  stockReleasedAt?: string | null;
  confirmedAt?: string | null;
  shippedAt?: string | null;
  deliveredAt?: string | null;
  cancelledAt?: string | null;
  internalNote?: string | null;
  createdAt: string;
  updatedAt: string;
};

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

type OrderResponse = {
  success: boolean;
  message: string;
  data: Order;
};

type AuditResponse = {
  success: boolean;
  message: string;
  data: {
    logs: AuditLog[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
      hasNextPage: boolean;
      hasPreviousPage: boolean;
    };
  };
};

function formatPrice(value: number | null | undefined) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";

  return new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency: "BDT",
    maximumFractionDigits: 2,
  }).format(value);
}

function formatDate(value: string | null | undefined) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-BD", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatLabel(value: string | null | undefined) {
  if (!value) return "Not available";

  return value
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function StatusBadge({ status }: { status: string }) {
  const positive = [
    "confirmed",
    "verified",
    "paid",
    "delivered",
    "shipped",
  ].includes(status);

  const negative = ["cancelled", "failed", "returned"].includes(status);

  const style = positive
    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
    : negative
      ? "border-red-200 bg-red-50 text-red-700"
      : "border-amber-200 bg-amber-50 text-amber-700";

  return (
    <span
      className={`inline-flex rounded-md border px-2.5 py-1 text-[10px] font-bold ${style}`}
    >
      {formatLabel(status)}
    </span>
  );
}

function Section({
  title,
  description,
  icon,
  children,
}: {
  title: string;
  description?: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-[#e5e5e0] bg-white">
      <div className="flex items-start gap-3 border-b border-[#e5e5e0] px-4 py-4 sm:px-5">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#f5f5f2] text-[#555550]">
          {icon}
        </div>

        <div>
          <h2 className="text-sm font-bold">{title}</h2>
          {description && (
            <p className="mt-1 text-[11px] font-medium leading-5 text-[#85857e]">
              {description}
            </p>
          )}
        </div>
      </div>

      <div className="p-4 sm:p-5">{children}</div>
    </section>
  );
}

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 border-b border-[#eeeeeb] py-3 last:border-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <span className="text-[11px] font-medium text-[#85857e]">{label}</span>
      <span className="wrap-break-word text-xs font-semibold text-[#30302d] sm:text-right">
        {value ?? "—"}
      </span>
    </div>
  );
}

function TimelineItem({
  label,
  date,
  description,
}: {
  label: string;
  date?: string | null;
  description?: string;
}) {
  if (!date) return null;

  return (
    <div className="relative flex gap-3 pb-6 last:pb-0">
      <div className="relative flex flex-col items-center">
        <span className="z-10 mt-1 size-2.5 rounded-full border-2 border-[#555550] bg-white" />
        <span className="absolute top-3 h-full w-px bg-[#e5e5e0]" />
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-xs font-bold">{label}</p>
        {description && (
          <p className="mt-1 text-[11px] text-[#77776f]">{description}</p>
        )}
        <p className="mt-1 text-[10px] font-medium text-[#85857e]">
          {formatDate(date)}
        </p>
      </div>
    </div>
  );
}

export default function OrderDetailsPage() {
  const params = useParams<{ orderId: string }>();
  const orderId = params.orderId;

  const [order, setOrder] = useState<Order | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [auditLoading, setAuditLoading] = useState(true);
  const [error, setError] = useState("");
  const [auditError, setAuditError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const fetchDetails = useCallback(async () => {
    const response = await fetch(
      `/api/admin/orders/${encodeURIComponent(orderId)}`,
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
        `/session/refresh?returnTo=${encodeURIComponent(`/orders/${orderId}`)}`,
      );
      return null;
    }

    const result = (await response.json()) as OrderResponse;

    if (!response.ok || !result.success || !result.data) {
      throw new Error(result.message || "Unable to load order details.");
    }

    return result.data;
  }, [orderId]);

  const fetchAuditLogs = useCallback(async () => {
    const query = new URLSearchParams({
      page: "1",
      limit: "50",
      targetId: orderId,
    });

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
        `/session/refresh?returnTo=${encodeURIComponent(`/orders/${orderId}`)}`,
      );
      return null;
    }

    const result = (await response.json()) as AuditResponse;

    if (!response.ok || !result.success || !result.data) {
      throw new Error(result.message || "Unable to load order history.");
    }

    return result.data.logs;
  }, [orderId]);

  useEffect(() => {
    let cancelled = false;

    fetchDetails()
      .then((data) => {
        if (!cancelled && data) {
          setOrder(data);
          setError("");
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load order details.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    fetchAuditLogs()
      .then((logs) => {
        if (!cancelled && logs) {
          setAuditLogs(logs);
          setAuditError("");
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setAuditError(
            err instanceof Error
              ? err.message
              : "Unable to load order history.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setAuditLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [fetchDetails, fetchAuditLogs, refreshKey]);

  function refresh() {
    setError("");
    setAuditError("");
    setLoading(true);
    setAuditLoading(true);
    setRefreshKey((value) => value + 1);
  }

  async function copyOrderNumber() {
    if (!order) return;

    try {
      await navigator.clipboard.writeText(order.orderNumber);
    } catch {
      setError("Unable to copy the order number.");
    }
  }

  if (loading && !order) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3">
        <div className="size-7 animate-spin rounded-full border-2 border-[#e5e5e0] border-t-[#171717]" />
        <p className="text-xs font-semibold text-[#85857e]">
          Loading order details...
        </p>
      </div>
    );
  }

  if (error && !order) {
    return (
      <div className="space-y-5">
        <Link
          href="/orders"
          className="inline-flex items-center gap-2 text-xs font-bold text-[#555550] hover:text-black"
        >
          <LuArrowLeft size={15} />
          Back to orders
        </Link>

        <div
          role="alert"
          className="border border-red-200 bg-red-50 p-5 text-sm font-semibold text-red-700"
        >
          {error}
        </div>

        <button
          type="button"
          onClick={refresh}
          className="flex items-center gap-2 rounded-lg bg-[#171717] px-5 py-3 text-xs font-bold text-white"
        >
          <LuRefreshCw size={14} />
          Try again
        </button>
      </div>
    );
  }

  if (!order) return null;

  const timeline = [
    {
      label: "Order placed",
      date: order.createdAt,
      description: "Order successfully created.",
    },
    {
      label: "Order confirmed",
      date: order.confirmedAt,
      description: "Phone verification completed successfully.",
    },
    {
      label: "Order shipped",
      date: order.shippedAt,
      description: "Order marked as shipped.",
    },
    {
      label: "Order delivered",
      date: order.deliveredAt,
      description: "Order marked as delivered.",
    },
    {
      label: "Order cancelled",
      date: order.cancelledAt,
      description: "Order was cancelled.",
    },
  ].filter((item) => item.date);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/orders"
            className="inline-flex items-center gap-2 text-[11px] font-bold text-[#77776f] transition-colors hover:text-black"
          >
            <LuArrowLeft size={15} />
            Back to orders
          </Link>

          <p className="mt-5 text-[10px] font-bold uppercase tracking-[0.2em] text-[#85857e]">
            Commerce management
          </p>

          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {order.orderNumber}
            </h1>

            <button
              type="button"
              onClick={copyOrderNumber}
              title="Copy order number"
              aria-label="Copy order number"
              className="flex size-8 items-center justify-center rounded-lg border border-[#e5e5e0] text-[#77776f] hover:bg-[#f5f5f2]"
            >
              <LuCopy size={14} />
            </button>
          </div>

          <p className="mt-2 text-xs font-medium text-[#85857e]">
            Created {formatDate(order.createdAt)}
          </p>
        </div>

        <button
          type="button"
          onClick={refresh}
          disabled={loading}
          className="flex h-10 items-center justify-center gap-2 rounded-lg border border-[#e5e5e0] px-4 text-xs font-bold text-[#555550] hover:bg-[#f7f7f5] disabled:opacity-40"
        >
          <LuRefreshCw size={14} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700"
        >
          {error}
        </div>
      )}

      {/* Status overview */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Order status", value: order.status },
          { label: "Verification", value: order.verification.status },
          { label: "Payment", value: order.payment.status },
          { label: "Fulfillment", value: order.fulfillmentStatus },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-[#e5e5e0] bg-white p-4"
          >
            <p className="text-[9px] font-bold uppercase tracking-widest text-[#85857e]">
              {item.label}
            </p>
            <div className="mt-3">
              <StatusBadge status={item.value} />
            </div>
          </div>
        ))}
      </div>

      {/* Customer and delivery */}
      <div className="grid gap-5 xl:grid-cols-2">
        <Section
          title="Customer information"
          description="Customer identity and contact information"
          icon={<LuUserRound size={17} />}
        >
          <InfoRow
            label="Customer type"
            value={formatLabel(order.customer.type)}
          />
          <InfoRow label="Customer name" value={order.customer.name} />
          <InfoRow
            label="Phone number"
            value={
              <a
                href={`tel:${order.customer.phone}`}
                className="inline-flex items-center gap-2 text-[#315f91] hover:underline"
              >
                <LuPhone size={13} />
                {order.customer.phone}
              </a>
            }
          />
          {order.customer.email && (
            <InfoRow label="Email" value={order.customer.email} />
          )}
          {order.customer.customerId && (
            <InfoRow
              label="Customer ID"
              value={
                <span className="font-mono text-[10px]">
                  {order.customer.customerId}
                </span>
              }
            />
          )}
        </Section>

        <Section
          title="Delivery address"
          description="Shipping destination supplied with this order"
          icon={<LuMapPin size={17} />}
        >
          <InfoRow
            label="Recipient"
            value={order.shippingAddress.recipientName}
          />
          <InfoRow label="Delivery phone" value={order.shippingAddress.phone} />
          <InfoRow
            label="Division"
            value={order.shippingAddress.divisionName}
          />
          <InfoRow
            label="District"
            value={order.shippingAddress.districtName}
          />
          <InfoRow label="Upazila" value={order.shippingAddress.upazilaName} />
          <InfoRow
            label="Street address"
            value={order.shippingAddress.streetAddress}
          />
          {order.shippingAddress.deliveryNote && (
            <InfoRow
              label="Delivery note"
              value={order.shippingAddress.deliveryNote}
            />
          )}
        </Section>
      </div>

      {/* Items */}
      <Section
        title="Order items"
        description={`${order.items.length} product line(s), ${order.items.reduce((sum, item) => sum + item.quantity, 0)} total unit(s)`}
        icon={<LuPackage size={17} />}
      >
        <div className="divide-y divide-[#eeeeeb]">
          {order.items.map((item, index) => (
            <div
              key={`${item.variantId}-${index}`}
              className="flex flex-col gap-4 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                {item.imageUrl ? (
                  <Image
                    src={item.imageUrl}
                    alt={item.productName}
                    width={64}
                    height={64}
                    unoptimized
                    className="size-16 shrink-0 rounded-lg border border-[#e5e5e0] bg-[#f7f7f5] object-cover"
                  />
                ) : (
                  <div className="flex size-16 shrink-0 items-center justify-center rounded-lg border border-[#e5e5e0] bg-[#f7f7f5]">
                    <LuPackage size={22} className="text-[#a0a09a]" />
                  </div>
                )}

                <div className="min-w-0">
                  <p className="text-xs font-bold">{item.productName}</p>
                  <p className="mt-1 text-[10px] font-medium text-[#85857e]">
                    SKU: {item.sku}
                  </p>
                  <p className="mt-1 text-[10px] font-medium text-[#85857e]">
                    {[item.size, item.color].filter(Boolean).join(" / ") ||
                      "No variant description"}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 sm:w-85">
                <div>
                  <p className="text-[9px] font-bold uppercase text-[#85857e]">
                    Qty
                  </p>
                  <p className="mt-1 text-xs font-bold">{item.quantity}</p>
                </div>
                <div>
                  <p className="text-[9px] font-bold uppercase text-[#85857e]">
                    Unit price
                  </p>
                  <p className="mt-1 text-xs font-bold">
                    {formatPrice(item.unitPrice)}
                  </p>
                </div>
                <div>
                  <p className="text-[9px] font-bold uppercase text-[#85857e]">
                    Subtotal
                  </p>
                  <p className="mt-1 text-xs font-bold">
                    {formatPrice(item.lineSubtotal)}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </Section>

      {/* Financial breakdown */}
      <div className="grid gap-5 xl:grid-cols-2">
        <Section
          title="Order financial breakdown"
          description="Customer-facing order amounts"
          icon={<LuReceipt size={17} />}
        >
          <InfoRow
            label="Subtotal"
            value={formatPrice(order.totals.subtotal)}
          />
          <InfoRow
            label="Item discounts"
            value={formatPrice(order.totals.itemDiscountTotal)}
          />
          <InfoRow
            label="Shipping discount"
            value={formatPrice(order.totals.shippingDiscount)}
          />
          <InfoRow
            label="Total discounts"
            value={formatPrice(order.totals.discountTotal)}
          />
          <InfoRow
            label="Delivery charge"
            value={formatPrice(order.totals.deliveryCharge)}
          />

          <div className="mt-3 flex items-center justify-between border-t border-[#e5e5e0] pt-4">
            <span className="text-xs font-bold">Customer payable</span>
            <span className="text-lg font-bold tabular-nums">
              {formatPrice(order.totals.grandTotal)}
            </span>
          </div>
        </Section>

        <Section
          title="Internal cost breakdown"
          description="Recorded cost snapshots, not net profit"
          icon={<LuCreditCard size={17} />}
        >
          <InfoRow
            label="Product cost total"
            value={formatPrice(order.totals.totalCost)}
          />
          <InfoRow
            label="Courier cost"
            value={formatPrice(order.totals.courierCost)}
          />

          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3">
            <p className="text-[11px] font-bold text-amber-800">
              Cost and profitability note
            </p>
            <p className="mt-1 text-[10px] font-medium leading-5 text-amber-800">
              These are recorded product and courier costs. They do not include
              every possible business expense, payment fee, return cost or
              operational overhead. Do not interpret their difference as net
              profit.
            </p>
          </div>
        </Section>
      </div>

      {/* Promotions */}
      {order.appliedPromotions.length > 0 && (
        <Section
          title="Applied promotions"
          description="Promotional benefits recorded on this order"
          icon={<LuReceipt size={17} />}
        >
          <div className="divide-y divide-[#eeeeeb]">
            {order.appliedPromotions.map((promotion, index) => (
              <div
                key={`${promotion.promotionId ?? promotion.code ?? promotion.name}-${index}`}
                className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="text-xs font-bold">{promotion.name}</p>
                  <p className="mt-1 text-[10px] font-medium text-[#85857e]">
                    {promotion.code || "No code"} ·{" "}
                    {formatLabel(promotion.benefitType)}
                  </p>
                </div>
                <p className="text-xs font-bold">
                  {formatPrice(promotion.discountAmount)}
                </p>
              </div>
            ))}
          </div>
        </Section>
      )}

      {/* Payment and verification */}
      <div className="grid gap-5 xl:grid-cols-2">
        <Section
          title="Payment information"
          description="Payment method and recorded payment state"
          icon={<LuCreditCard size={17} />}
        >
          <InfoRow label="Method" value={formatLabel(order.payment.method)} />
          <InfoRow
            label="Status"
            value={<StatusBadge status={order.payment.status} />}
          />
          <InfoRow label="Paid at" value={formatDate(order.payment.paidAt)} />
          <InfoRow
            label="Transaction reference"
            value={order.payment.transactionReference || "—"}
          />
        </Section>

        <Section
          title="Phone verification"
          description="Order confirmation and verification record"
          icon={<LuShieldCheck size={17} />}
        >
          <InfoRow
            label="Verification status"
            value={<StatusBadge status={order.verification.status} />}
          />
          <InfoRow
            label="Verification method"
            value={formatLabel(order.verification.method)}
          />
          <InfoRow
            label="Verified at"
            value={formatDate(order.verification.verifiedAt)}
          />
          <InfoRow
            label="Verified by"
            value={order.verification.verifiedBy || "—"}
          />
          <InfoRow
            label="Stock reservation expires"
            value={formatDate(order.stockReservedUntil)}
          />
          <InfoRow
            label="Stock released at"
            value={formatDate(order.stockReleasedAt)}
          />
        </Section>
      </div>

      {/* Fulfillment */}
      <Section
        title="Fulfillment and order timeline"
        description="Recorded progress timestamps"
        icon={<LuTruck size={17} />}
      >
        <div className="grid gap-6 lg:grid-cols-2">
          <div>
            <InfoRow
              label="Order status"
              value={<StatusBadge status={order.status} />}
            />
            <InfoRow
              label="Fulfillment status"
              value={<StatusBadge status={order.fulfillmentStatus} />}
            />
            <InfoRow label="Last updated" value={formatDate(order.updatedAt)} />
          </div>

          <div className="rounded-xl border border-[#e5e5e0] bg-[#fafaf9] p-4">
            <p className="mb-4 text-[10px] font-bold uppercase tracking-widest text-[#85857e]">
              Order events
            </p>

            {timeline.length > 0 ? (
              timeline.map((item) => (
                <TimelineItem
                  key={item.label}
                  label={item.label}
                  date={item.date}
                  description={item.description}
                />
              ))
            ) : (
              <p className="text-xs text-[#85857e]">
                No timeline events available.
              </p>
            )}
          </div>
        </div>
      </Section>

      {/* Internal note */}
      {order.internalNote && (
        <Section
          title="Internal note"
          description="Private administrative information"
          icon={<LuActivity size={17} />}
        >
          <p className="whitespace-pre-wrap text-xs leading-6 text-[#555550]">
            {order.internalNote}
          </p>
        </Section>
      )}

      {/* Audit history */}
      <Section
        title="Administrative history"
        description="Recorded administrative actions related to this order"
        icon={<LuClock3 size={17} />}
      >
        {auditLoading ? (
          <div className="flex items-center gap-3 py-6">
            <div className="size-5 animate-spin rounded-full border-2 border-[#e5e5e0] border-t-[#171717]" />
            <p className="text-xs font-semibold text-[#85857e]">
              Loading order history...
            </p>
          </div>
        ) : auditError ? (
          <div
            role="alert"
            className="rounded-lg border border-amber-200 bg-amber-50 p-4"
          >
            <p className="text-xs font-semibold text-amber-800">{auditError}</p>
          </div>
        ) : auditLogs.length === 0 ? (
          <div className="py-6 text-center">
            <LuActivity size={25} className="mx-auto text-[#a0a09a]" />
            <p className="mt-3 text-xs font-bold">
              No administrative activity yet
            </p>
            <p className="mt-1 text-[10px] text-[#85857e]">
              Administrative actions recorded for this order will appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#eeeeeb]">
            {auditLogs.map((log) => (
              <article
                key={log.id}
                className="space-y-2 py-4 first:pt-0 last:pb-0"
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs font-bold">{log.eventTitle}</p>
                  <p className="text-[10px] font-medium text-[#85857e]">
                    {formatDate(log.createdAt)}
                  </p>
                </div>

                <p className="text-[11px] leading-5 text-[#555550]">
                  {log.eventDescription}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[10px] font-semibold text-[#77776f]">
                    {log.admin?.email ?? "System / unavailable"}
                  </p>
                  <span className="rounded-md bg-[#f1f1ee] px-2 py-1 text-[9px] font-bold text-[#555550]">
                    {formatLabel(log.action)}
                  </span>
                </div>
              </article>
            ))}
          </div>
        )}
      </Section>

      <div className="flex justify-start border-t border-[#e5e5e0] pt-5">
        <Link
          href="/orders"
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#e5e5e0] px-4 text-xs font-bold text-[#555550] hover:bg-[#f7f7f5]"
        >
          <LuArrowLeft size={14} />
          Back to all orders
        </Link>
      </div>
    </div>
  );
}
