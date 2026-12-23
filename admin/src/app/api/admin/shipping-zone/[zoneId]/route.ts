import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const ACCESS_COOKIE = "sepy_admin_access";

type RouteContext = {
  params: Promise<{ zoneId: string }>;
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

function isValidOrigin(request: NextRequest) {
  const configuredUrl = process.env.ADMIN_URL;
  const requestOrigin = request.headers.get("origin");

  if (!configuredUrl || !requestOrigin) return false;

  try {
    return new URL(requestOrigin).origin === new URL(configuredUrl).origin;
  } catch {
    return false;
  }
}

function isValidToken(token: string | undefined): token is string {
  return Boolean(
    token &&
    token.length <= 8192 &&
    /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token),
  );
}

async function forwardResponse(response: Response) {
  let data: unknown;

  try {
    data = await response.json();
  } catch {
    return jsonResponse(
      { success: false, message: "Invalid shipping zone service response" },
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
        : "Unable to process shipping zone request";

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
      { success: false, message: "Invalid shipping zone response structure" },
      502,
    );
  }

  return jsonResponse(data, response.status);
}

async function getZoneId(context: RouteContext) {
  const { zoneId } = await context.params;

  if (!/^[a-fA-F0-9]{24}$/.test(zoneId)) {
    return null;
  }

  return zoneId;
}

export async function GET(request: NextRequest, context: RouteContext) {
  const token = request.cookies.get(ACCESS_COOKIE)?.value;

  if (!isValidToken(token)) {
    return jsonResponse(
      { success: false, message: "Authentication required" },
      401,
    );
  }

  const zoneId = await getZoneId(context);

  if (!zoneId) {
    return jsonResponse(
      { success: false, message: "Invalid shipping zone ID" },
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

  let response: Response;

  try {
    response = await fetch(
      `${backendUrl.replace(/\/+$/, "")}/api/v1/admin/shipping-zones/${zoneId}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
        cache: "no-store",
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(10_000)]),
      },
    );
  } catch {
    return jsonResponse(
      { success: false, message: "Shipping zone service is unavailable" },
      502,
    );
  }

  return forwardResponse(response);
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  if (!isValidOrigin(request)) {
    return jsonResponse(
      { success: false, message: "Forbidden request origin" },
      403,
    );
  }

  const token = request.cookies.get(ACCESS_COOKIE)?.value;

  if (!isValidToken(token)) {
    return jsonResponse(
      { success: false, message: "Authentication required" },
      401,
    );
  }

  const zoneId = await getZoneId(context);

  if (!zoneId) {
    return jsonResponse(
      { success: false, message: "Invalid shipping zone ID" },
      400,
    );
  }

  const contentType = request.headers.get("content-type");

  if (
    !contentType ||
    contentType.split(";")[0].trim().toLowerCase() !== "application/json"
  ) {
    return jsonResponse(
      { success: false, message: "Content-Type must be application/json" },
      415,
    );
  }

  let body: unknown;

  try {
    const rawBody = await request.text();

    if (rawBody.length > 100_000) {
      return jsonResponse(
        { success: false, message: "Request body is too large" },
        413,
      );
    }

    body = JSON.parse(rawBody);
  } catch {
    return jsonResponse(
      { success: false, message: "Invalid JSON request body" },
      400,
    );
  }

  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return jsonResponse(
      { success: false, message: "Invalid shipping zone payload" },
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

  let response: Response;

  try {
    response = await fetch(
      `${backendUrl.replace(/\/+$/, "")}/api/v1/admin/shipping-zones/${zoneId}`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(body),
        cache: "no-store",
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(10_000)]),
      },
    );
  } catch {
    return jsonResponse(
      { success: false, message: "Shipping zone service is unavailable" },
      502,
    );
  }

  return forwardResponse(response);
}
