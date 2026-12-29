import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const ACCESS_COOKIE = "sepy_admin_access";

type RouteContext = {
  params: Promise<{
    orderId: string;
  }>;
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

function getBackendUrl(): string | null {
  const url = process.env.BACKEND_API_URL;

  return url ? url.replace(/\/+$/, "") : null;
}

export async function GET(request: NextRequest, context: RouteContext) {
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

  const backendUrl = getBackendUrl();

  if (!backendUrl) {
    return jsonResponse(
      { success: false, message: "Server configuration error" },
      500,
    );
  }

  const timeoutSignal = AbortSignal.timeout(10_000);
  const upstreamSignal = AbortSignal.any([request.signal, timeoutSignal]);

  let response: Response;

  try {
    response = await fetch(
      `${backendUrl}/api/v1/admin/orders/${encodeURIComponent(orderId)}`,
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
          ? "Order details request timed out"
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
        : "Unable to retrieve order details";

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
    Array.isArray(data.data)
  ) {
    return jsonResponse(
      { success: false, message: "Invalid order details response structure" },
      502,
    );
  }

  return jsonResponse(data, 200);
}
