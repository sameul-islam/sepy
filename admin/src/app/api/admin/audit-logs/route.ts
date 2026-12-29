import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const ACCESS_COOKIE = "sepy_admin_access";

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

  const allowed = new Set(["page", "limit", "action", "adminId", "targetId"]);

  for (const key of params.keys()) {
    if (!allowed.has(key)) {
      return jsonResponse(
        { success: false, message: "Unsupported query parameter" },
        400,
      );
    }
  }

  const page = Number(params.get("page") ?? "1");
  const limit = Number(params.get("limit") ?? "20");
  const action = params.get("action");
  const adminId = params.get("adminId");
  const targetId = params.get("targetId");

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

  const allowedActions = new Set([
    "customer.status_changed",
    "customer.deleted",
    "order.verified",
    "order.cancelled",
    "order.expired",
  ]);

  if (action && !allowedActions.has(action)) {
    return jsonResponse(
      { success: false, message: "Invalid audit action" },
      400,
    );
  }

  if (
    (adminId && !/^[a-f\d]{24}$/i.test(adminId)) ||
    (targetId && !/^[a-f\d]{24}$/i.test(targetId))
  ) {
    return jsonResponse({ success: false, message: "Invalid filter ID" }, 400);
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
  });

  if (action) query.set("action", action);
  if (adminId) query.set("adminId", adminId);
  if (targetId) query.set("targetId", targetId);

  const timeoutSignal = AbortSignal.timeout(10_000);
  const upstreamSignal = AbortSignal.any([request.signal, timeoutSignal]);

  let response: Response;

  try {
    response = await fetch(
      `${backendUrl.replace(/\/+$/, "")}/api/v1/admin/audit-logs?${query}`,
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
          ? "Audit service request timed out"
          : "Audit service is unavailable",
      },
      timeoutSignal.aborted ? 504 : 502,
    );
  }

  let data: unknown;

  try {
    data = await response.json();
  } catch {
    return jsonResponse(
      { success: false, message: "Invalid audit service response" },
      502,
    );
  }

  if (!response.ok) {
    const status = [400, 401, 403, 404, 422, 429].includes(response.status)
      ? response.status
      : 502;

    const message =
      typeof data === "object" &&
      data !== null &&
      "message" in data &&
      typeof data.message === "string"
        ? data.message
        : "Unable to retrieve audit logs";

    return jsonResponse({ success: false, message }, status);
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
    !("logs" in data.data) ||
    !Array.isArray(data.data.logs) ||
    !("pagination" in data.data)
  ) {
    return jsonResponse(
      { success: false, message: "Invalid audit response structure" },
      502,
    );
  }

  return jsonResponse(data, 200);
}
