import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const ACCESS_COOKIE = "sepy_admin_access";

type RouteContext = {
  params: Promise<{
    orderId: string;
  }>;
};

type VerificationInput =
  | {
      outcome: "verified";
      method: "phone_call" | "admin_review";
      note?: string;
    }
  | {
      outcome: "failed";
      method: "phone_call" | "admin_review";
      failureReason: string;
      note?: string;
    };

function jsonResponse(body: unknown, status: number) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate",
      Pragma: "no-cache",
    },
  });
}

function getAccessToken(request: NextRequest): string | null {
  const token = request.cookies.get(ACCESS_COOKIE)?.value;

  if (
    !token ||
    token.length > 8192 ||
    !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)
  ) {
    return null;
  }

  return token;
}

function validateVerificationInput(value: unknown): VerificationInput | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }

  const input = value as Record<string, unknown>;

  if (input.method !== "phone_call" && input.method !== "admin_review") {
    return null;
  }

  if (
    input.note !== undefined &&
    (typeof input.note !== "string" || input.note.trim().length > 2000)
  ) {
    return null;
  }

  if (input.outcome === "verified") {
    const allowedKeys = new Set(["outcome", "method", "note"]);

    if (Object.keys(input).some((key) => !allowedKeys.has(key))) {
      return null;
    }

    return {
      outcome: "verified",
      method: input.method,
      ...(typeof input.note === "string" ? { note: input.note.trim() } : {}),
    };
  }

  if (input.outcome === "failed") {
    const allowedKeys = new Set(["outcome", "method", "failureReason", "note"]);

    if (
      Object.keys(input).some((key) => !allowedKeys.has(key)) ||
      typeof input.failureReason !== "string" ||
      input.failureReason.trim().length < 3 ||
      input.failureReason.trim().length > 500
    ) {
      return null;
    }

    return {
      outcome: "failed",
      method: input.method,
      failureReason: input.failureReason.trim(),
      ...(typeof input.note === "string" ? { note: input.note.trim() } : {}),
    };
  }

  return null;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const token = getAccessToken(request);

  if (!token) {
    return jsonResponse(
      { success: false, message: "Authentication required" },
      401,
    );
  }

  const { orderId } = await context.params;

  if (!/^[a-f\d]{24}$/i.test(orderId)) {
    return jsonResponse({ success: false, message: "Invalid order ID" }, 400);
  }

  if (request.nextUrl.searchParams.size > 0) {
    return jsonResponse(
      { success: false, message: "Unsupported query parameters" },
      400,
    );
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return jsonResponse(
      { success: false, message: "Invalid JSON request body" },
      400,
    );
  }

  const input = validateVerificationInput(body);

  if (!input) {
    return jsonResponse(
      { success: false, message: "Invalid verification information" },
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

  const timeoutSignal = AbortSignal.timeout(15_000);
  const upstreamSignal = AbortSignal.any([request.signal, timeoutSignal]);

  let response: Response;

  try {
    response = await fetch(
      `${backendUrl.replace(/\/+$/, "")}/api/v1/admin/orders/${encodeURIComponent(orderId)}/verification`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(input),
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
          ? "Order verification request timed out"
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
        : "Unable to update order verification";

    return jsonResponse({ success: false, message }, safeStatus);
  }

  if (
    typeof data !== "object" ||
    data === null ||
    !("success" in data) ||
    data.success !== true ||
    !("data" in data)
  ) {
    return jsonResponse(
      { success: false, message: "Invalid verification response structure" },
      502,
    );
  }

  return jsonResponse(data, 200);
}
