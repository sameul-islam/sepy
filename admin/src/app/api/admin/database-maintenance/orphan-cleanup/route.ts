import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const ACCESS_COOKIE = "sepy_admin_access";
const REQUIRED_CONFIRMATION = "DELETE_ORPHAN_RECORDS";

function jsonResponse(body: unknown, status: number) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate",
      Pragma: "no-cache",
    },
  });
}

export async function POST(request: NextRequest) {
  // 1. Validate request origin
  const origin = request.headers.get("origin");

  if (!origin || origin !== request.nextUrl.origin) {
    return jsonResponse(
      { success: false, message: "Invalid request origin" },
      403,
    );
  }

  // 2. Validate content type
  const contentType = request.headers.get("content-type") ?? "";

  if (!/^application\/json(?:\s*;|$)/i.test(contentType)) {
    return jsonResponse(
      { success: false, message: "Content-Type must be application/json" },
      415,
    );
  }

  // 3. Validate authentication token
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

  // 4. Validate request body size
  const contentLength = Number(request.headers.get("content-length") ?? "0");

  if (contentLength > 1024) {
    return jsonResponse(
      { success: false, message: "Request body is too large" },
      413,
    );
  }

  // 5. Parse and strictly validate confirmation
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return jsonResponse(
      { success: false, message: "Invalid JSON request body" },
      400,
    );
  }

  if (
    typeof body !== "object" ||
    body === null ||
    Array.isArray(body) ||
    Object.keys(body).length !== 1 ||
    !("confirmation" in body) ||
    body.confirmation !== REQUIRED_CONFIRMATION
  ) {
    return jsonResponse(
      {
        success: false,
        message: "Invalid cleanup confirmation",
      },
      400,
    );
  }

  // 6. Validate backend configuration
  const backendUrl = process.env.BACKEND_API_URL;

  if (!backendUrl) {
    return jsonResponse(
      { success: false, message: "Server configuration error" },
      500,
    );
  }

  // 7. Forward authenticated cleanup request
  const timeoutSignal = AbortSignal.timeout(30_000);

  const upstreamSignal = AbortSignal.any([request.signal, timeoutSignal]);

  let response: Response;

  try {
    response = await fetch(
      `${backendUrl.replace(/\/+$/, "")}/api/v1/admin/database-maintenance/orphan-cleanup`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          confirmation: REQUIRED_CONFIRMATION,
        }),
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
          ? "Orphan cleanup request timed out"
          : "Database maintenance service is unavailable",
      },
      timeoutSignal.aborted ? 504 : 502,
    );
  }

  // 8. Validate backend response
  let data: unknown;

  try {
    data = await response.json();
  } catch {
    return jsonResponse(
      {
        success: false,
        message: "Invalid cleanup service response",
      },
      502,
    );
  }

  if (!response.ok) {
    const status = [400, 401, 403, 404, 409, 422, 429].includes(response.status)
      ? response.status
      : 502;

    const message =
      typeof data === "object" &&
      data !== null &&
      "message" in data &&
      typeof data.message === "string"
        ? data.message
        : "Unable to complete orphan cleanup";

    return jsonResponse({ success: false, message }, status);
  }

  if (
    typeof data !== "object" ||
    data === null ||
    Array.isArray(data) ||
    !("success" in data) ||
    data.success !== true ||
    !("data" in data) ||
    typeof data.data !== "object" ||
    data.data === null ||
    Array.isArray(data.data) ||
    !("operationId" in data.data) ||
    typeof data.data.operationId !== "string" ||
    !("totalDeleted" in data.data) ||
    typeof data.data.totalDeleted !== "number" ||
    !Number.isInteger(data.data.totalDeleted) ||
    data.data.totalDeleted < 0 ||
    !("collections" in data.data) ||
    !Array.isArray(data.data.collections)
  ) {
    return jsonResponse(
      {
        success: false,
        message: "Invalid cleanup response structure",
      },
      502,
    );
  }

  return jsonResponse(data, 200);
}
