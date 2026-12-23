import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const ACCESS_COOKIE = "sepy_admin_access";

type RouteContext = {
  params: Promise<{ code: string }>;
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

export async function PATCH(request: NextRequest, context: RouteContext) {
  if (!isValidOrigin(request)) {
    return jsonResponse(
      { success: false, message: "Forbidden request origin" },
      403,
    );
  }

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

  const { code } = await context.params;

  if (!/^[A-Za-z0-9_-]{1,32}$/.test(code)) {
    return jsonResponse(
      { success: false, message: "Invalid geography code" },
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

    if (rawBody.length > 4096) {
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
      { success: false, message: "Invalid geography update payload" },
      400,
    );
  }

  const payload = body as Record<string, unknown>;
  const allowedKeys = new Set(["name", "isActive", "sortOrder"]);

  if (
    Object.keys(payload).length === 0 ||
    Object.keys(payload).some((key) => !allowedKeys.has(key))
  ) {
    return jsonResponse(
      { success: false, message: "Invalid geography update fields" },
      400,
    );
  }

  if (
    "name" in payload &&
    (typeof payload.name !== "object" ||
      payload.name === null ||
      Array.isArray(payload.name))
  ) {
    return jsonResponse(
      { success: false, message: "Invalid geography name" },
      400,
    );
  }

  if ("name" in payload) {
    const name = payload.name as Record<string, unknown>;
    const keys = Object.keys(name);

    if (
      keys.length === 0 ||
      keys.some((key) => key !== "local" && key !== "en") ||
      keys.some(
        (key) =>
          typeof name[key] !== "string" ||
          !(name[key] as string).trim() ||
          (name[key] as string).trim().length > 150,
      )
    ) {
      return jsonResponse(
        { success: false, message: "Invalid geography name fields" },
        400,
      );
    }
  }

  if ("isActive" in payload && typeof payload.isActive !== "boolean") {
    return jsonResponse(
      { success: false, message: "Invalid active status" },
      400,
    );
  }

  if (
    "sortOrder" in payload &&
    (typeof payload.sortOrder !== "number" ||
      !Number.isSafeInteger(payload.sortOrder) ||
      payload.sortOrder < 0 ||
      payload.sortOrder > 1_000_000)
  ) {
    return jsonResponse({ success: false, message: "Invalid sort order" }, 400);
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
      `${backendUrl.replace(/\/+$/, "")}/api/v1/admin/geography/${encodeURIComponent(code)}`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      },
    );
  } catch {
    return jsonResponse(
      { success: false, message: "Geography service is unavailable" },
      502,
    );
  }

  let data: unknown;

  try {
    data = await response.json();
  } catch {
    return jsonResponse(
      { success: false, message: "Invalid geography service response" },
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
        : "Unable to update geography area";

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
      { success: false, message: "Invalid geography update response" },
      502,
    );
  }

  return jsonResponse(data, 200);
}
