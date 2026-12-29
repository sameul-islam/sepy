import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const ACCESS_COOKIE = "sepy_admin_access";

const allowedStatuses = [
  "placed",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
  "returned",
] as const;

const allowedVerificationStatuses = ["pending", "verified", "failed"] as const;

const allowedPaymentStatuses = [
  "pending",
  "paid",
  "failed",
  "partially_refunded",
  "refunded",
] as const;

function jsonResponse(body: unknown, status: number) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate",
      Pragma: "no-cache",
    },
  });
}

export async function GET(request: NextRequest) {
  const token = request.cookies.get(ACCESS_COOKIE)?.value;

  if (
    !token ||
    token.length > 8192 ||
    !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)
  ) {
    return jsonResponse(
      { success: false, message: "Authentication required" },
      401,
    );
  }

  const params = request.nextUrl.searchParams;

  const allowedParameters = new Set([
    "page",
    "limit",
    "search",
    "status",
    "verificationStatus",
    "paymentStatus",
    "sort",
  ]);

  for (const key of params.keys()) {
    if (!allowedParameters.has(key)) {
      return jsonResponse(
        { success: false, message: "Unsupported query parameter" },
        400,
      );
    }
  }

  const page = Number(params.get("page") ?? "1");
  const limit = Number(params.get("limit") ?? "20");
  const search = params.get("search")?.trim();
  const status = params.get("status");
  const verificationStatus = params.get("verificationStatus");
  const paymentStatus = params.get("paymentStatus");
  const sort = params.get("sort") ?? "newest";

  if (
    !Number.isSafeInteger(page) ||
    page < 1 ||
    page > Math.floor(Number.MAX_SAFE_INTEGER / 100) ||
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > 100
  ) {
    return jsonResponse(
      { success: false, message: "Invalid pagination parameters" },
      400,
    );
  }

  if (search !== undefined && (search.length < 1 || search.length > 100)) {
    return jsonResponse(
      { success: false, message: "Invalid order search" },
      400,
    );
  }

  if (
    status &&
    !allowedStatuses.includes(status as (typeof allowedStatuses)[number])
  ) {
    return jsonResponse(
      { success: false, message: "Invalid order status" },
      400,
    );
  }

  if (
    verificationStatus &&
    !allowedVerificationStatuses.includes(
      verificationStatus as (typeof allowedVerificationStatuses)[number],
    )
  ) {
    return jsonResponse(
      { success: false, message: "Invalid verification status" },
      400,
    );
  }

  if (
    paymentStatus &&
    !allowedPaymentStatuses.includes(
      paymentStatus as (typeof allowedPaymentStatuses)[number],
    )
  ) {
    return jsonResponse(
      { success: false, message: "Invalid payment status" },
      400,
    );
  }

  if (sort !== "newest" && sort !== "oldest") {
    return jsonResponse(
      { success: false, message: "Invalid sort option" },
      400,
    );
  }

  const backendUrl = process.env.BACKEND_API_URL;

  if (!backendUrl) {
    return jsonResponse(
      { success: false, message: "Server configuration error" },
      500,
    );
  }

  const query = new URLSearchParams({
    page: String(page),
    limit: String(limit),
    sort,
  });

  if (search) query.set("search", search);
  if (status) query.set("status", status);
  if (verificationStatus) {
    query.set("verificationStatus", verificationStatus);
  }
  if (paymentStatus) query.set("paymentStatus", paymentStatus);

  const timeoutSignal = AbortSignal.timeout(10_000);
  const upstreamSignal = AbortSignal.any([request.signal, timeoutSignal]);

  let response: Response;

  try {
    response = await fetch(
      `${backendUrl.replace(/\/+$/, "")}/api/v1/admin/orders?${query}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
        cache: "no-store",
        signal: upstreamSignal,
      },
    );
  } catch {
    if (request.signal.aborted) {
      return new Response(null, { status: 499 });
    }

    return jsonResponse(
      {
        success: false,
        message: timeoutSignal.aborted
          ? "Order service request timed out"
          : "Order service is unavailable",
      },
      timeoutSignal.aborted ? 504 : 502,
    );
  }

  let data: unknown;

  try {
    data = await response.json();
  } catch {
    return jsonResponse(
      { success: false, message: "Invalid order service response" },
      502,
    );
  }

  if (!response.ok) {
    const safeStatus = [400, 401, 403, 404, 409, 422, 429].includes(
      response.status,
    )
      ? response.status
      : 502;

    const message =
      typeof data === "object" &&
      data !== null &&
      "message" in data &&
      typeof data.message === "string"
        ? data.message
        : "Unable to retrieve orders";

    return jsonResponse({ success: false, message }, safeStatus);
  }

  if (
    typeof data !== "object" ||
    data === null ||
    !("success" in data) ||
    data.success !== true ||
    !("data" in data) ||
    typeof data.data !== "object" ||
    data.data === null ||
    Array.isArray(data.data) ||
    !("orders" in data.data) ||
    !Array.isArray(data.data.orders) ||
    !("pagination" in data.data)
  ) {
    return jsonResponse(
      { success: false, message: "Invalid order response structure" },
      502,
    );
  }

  return jsonResponse(data, 200);
}
