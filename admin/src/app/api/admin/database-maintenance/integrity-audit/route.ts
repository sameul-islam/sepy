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

  const backendUrl = process.env.BACKEND_API_URL;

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
      `${backendUrl.replace(/\/+$/, "")}/api/v1/admin/database-maintenance/integrity-audit`,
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
          ? "Integrity audit request timed out"
          : "Database maintenance service is unavailable",
      },
      timeoutSignal.aborted ? 504 : 502,
    );
  }

  let data: unknown;

  try {
    data = await response.json();
  } catch {
    return jsonResponse(
      {
        success: false,
        message: "Invalid integrity audit service response",
      },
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
        : "Unable to run database integrity audit";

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
    !("status" in data.data) ||
    !["healthy", "issues_found"].includes(String(data.data.status)) ||
    !("summary" in data.data) ||
    typeof data.data.summary !== "object" ||
    data.data.summary === null ||
    !("checks" in data.data) ||
    !Array.isArray(data.data.checks)
  ) {
    return jsonResponse(
      {
        success: false,
        message: "Invalid integrity audit response structure",
      },
      502,
    );
  }

  return jsonResponse(data, 200);
}
