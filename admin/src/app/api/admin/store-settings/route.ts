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

function isValidToken(token: string | undefined): token is string {
  return Boolean(
    token &&
    token.length <= 8192 &&
    /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token),
  );
}

async function forwardRequest(request: NextRequest, method: "GET" | "PUT") {
  const token = request.cookies.get(ACCESS_COOKIE)?.value;

  if (!isValidToken(token)) {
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

  let body: string | undefined;

  if (method === "PUT") {
    const contentLength = Number(request.headers.get("content-length") ?? "0");

    if (contentLength > 20_000) {
      return jsonResponse(
        { success: false, message: "Request body is too large" },
        413,
      );
    }

    try {
      const payload: unknown = await request.json();

      if (
        typeof payload !== "object" ||
        payload === null ||
        Array.isArray(payload)
      ) {
        return jsonResponse(
          { success: false, message: "Invalid settings payload" },
          400,
        );
      }

      body = JSON.stringify(payload);
    } catch {
      return jsonResponse(
        { success: false, message: "Invalid JSON request body" },
        400,
      );
    }
  }

  const timeoutSignal = AbortSignal.timeout(10_000);
  const upstreamSignal = AbortSignal.any([request.signal, timeoutSignal]);

  let response: Response;

  try {
    response = await fetch(
      `${backendUrl.replace(/\/+$/, "")}/api/v1/admin/store-settings`,
      {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
          ...(method === "PUT" ? { "Content-Type": "application/json" } : {}),
        },
        ...(body ? { body } : {}),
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
          ? "Store settings request timed out"
          : "Store settings service is unavailable",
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
        message: "Invalid store settings service response",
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
        : "Unable to process store settings";

    return jsonResponse({ success: false, message }, status);
  }

  if (
    typeof data !== "object" ||
    data === null ||
    !("success" in data) ||
    data.success !== true ||
    !("data" in data) ||
    typeof data.data !== "object" ||
    data.data === null
  ) {
    return jsonResponse(
      {
        success: false,
        message: "Invalid store settings response structure",
      },
      502,
    );
  }

  return jsonResponse(data, 200);
}

export async function GET(request: NextRequest) {
  return forwardRequest(request, "GET");
}

export async function PUT(request: NextRequest) {
  return forwardRequest(request, "PUT");
}
