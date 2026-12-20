import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const ACCESS_COOKIE = "sepy_admin_access";

type RouteContext = {
  params: Promise<{ id: string }>;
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

function getAccessToken(request: NextRequest) {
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

function getBackendUrl() {
  const url = process.env.BACKEND_API_URL;
  return url ? url.replace(/\/+$/, "") : null;
}

export async function GET(request: NextRequest, context: RouteContext) {
  const accessToken = getAccessToken(request);

  if (!accessToken) {
    return jsonResponse(
      { success: false, message: "Authentication required" },
      401,
    );
  }

  const { id } = await context.params;

  if (!/^[a-f\d]{24}$/i.test(id)) {
    return jsonResponse(
      { success: false, message: "Invalid customer ID" },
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

  let response: Response;

  try {
    response = await fetch(`${backendUrl}/api/v1/admin/customers/${id}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return jsonResponse(
      { success: false, message: "Customer service is unavailable" },
      502,
    );
  }

  let data: unknown;

  try {
    data = await response.json();
  } catch {
    return jsonResponse(
      { success: false, message: "Invalid customer service response" },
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
        : "Unable to retrieve customer";

    return jsonResponse({ success: false, message }, status);
  }

  return jsonResponse(data, 200);
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  if (!isValidOrigin(request)) {
    return jsonResponse(
      { success: false, message: "Forbidden request origin" },
      403,
    );
  }

  const accessToken = getAccessToken(request);

  if (!accessToken) {
    return jsonResponse(
      { success: false, message: "Authentication required" },
      401,
    );
  }

  const { id } = await context.params;

  if (!/^[a-f\d]{24}$/i.test(id)) {
    return jsonResponse(
      { success: false, message: "Invalid customer ID" },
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

  if (
    typeof body !== "object" ||
    body === null ||
    Array.isArray(body) ||
    !("status" in body) ||
    (body.status !== "active" && body.status !== "suspended") ||
    Object.keys(body).length !== 1
  ) {
    return jsonResponse(
      { success: false, message: "Invalid customer status request" },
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

  let response: Response;

  try {
    response = await fetch(
      `${backendUrl}/api/v1/admin/customers/${id}/status`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(body),
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      },
    );
  } catch {
    return jsonResponse(
      { success: false, message: "Customer service is unavailable" },
      502,
    );
  }

  let data: unknown;

  try {
    data = await response.json();
  } catch {
    return jsonResponse(
      { success: false, message: "Invalid customer service response" },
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
        : "Unable to update customer status";

    return jsonResponse({ success: false, message }, status);
  }

  return jsonResponse(data, 200);
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  if (!isValidOrigin(request)) {
    return jsonResponse(
      { success: false, message: "Forbidden request origin" },
      403,
    );
  }

  const accessToken = getAccessToken(request);

  if (!accessToken) {
    return jsonResponse(
      { success: false, message: "Authentication required" },
      401,
    );
  }

  const { id } = await context.params;

  if (!/^[a-f\d]{24}$/i.test(id)) {
    return jsonResponse(
      { success: false, message: "Invalid customer ID" },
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

  let response: Response;

  try {
    response = await fetch(`${backendUrl}/api/v1/admin/customers/${id}`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    return jsonResponse(
      { success: false, message: "Customer service is unavailable" },
      502,
    );
  }

  let data: unknown;

  try {
    data = await response.json();
  } catch {
    return jsonResponse(
      { success: false, message: "Invalid customer service response" },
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
        : "Unable to delete customer";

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
    !("customerId" in data.data) ||
    data.data.customerId !== id ||
    !("deletedRecords" in data.data) ||
    typeof data.data.deletedRecords !== "object" ||
    data.data.deletedRecords === null
  ) {
    return jsonResponse(
      { success: false, message: "Invalid customer deletion response" },
      502,
    );
  }

  const deletedRecords = data.data.deletedRecords as Record<string, unknown>;
  const requiredCounts = [
    "customer",
    "customerIdentity",
    "customerSession",
    "customerEmailVerification",
    "customerPasswordReset",
    "customerEmailChange",
    "googleOAuthTransaction",
  ] as const;

  for (const key of requiredCounts) {
    if (
      !(key in deletedRecords) ||
      typeof deletedRecords[key] !== "number" ||
      !Number.isSafeInteger(deletedRecords[key]) ||
      deletedRecords[key] < 0
    ) {
      return jsonResponse(
        { success: false, message: "Invalid customer deletion counts" },
        502,
      );
    }
  }

  if (deletedRecords.customer !== 1) {
    return jsonResponse(
      { success: false, message: "Unexpected customer deletion result" },
      502,
    );
  }

  return jsonResponse(data, 200);
}
