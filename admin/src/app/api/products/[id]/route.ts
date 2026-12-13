import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const ACCESS_COOKIE = "sepy_admin_access";
const MAX_BODY_SIZE = 2_000_000;

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

function jsonResponse(body: Record<string, unknown>, status: number) {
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

function isValidProductId(id: string): boolean {
  return /^[a-f\d]{24}$/i.test(id);
}

function isValidOrigin(request: NextRequest): boolean {
  const configuredAdminUrl = process.env.ADMIN_URL;
  const requestOrigin = request.headers.get("origin");

  if (!configuredAdminUrl || !requestOrigin) {
    return false;
  }

  try {
    return new URL(requestOrigin).origin === new URL(configuredAdminUrl).origin;
  } catch {
    return false;
  }
}

function getBackendUrl(): string | null {
  const backendUrl = process.env.BACKEND_API_URL;

  if (!backendUrl) {
    return null;
  }

  return backendUrl.replace(/\/+$/, "");
}

function getForwardedStatus(status: number): number {
  return [400, 401, 403, 404, 409, 413, 422, 429].includes(status)
    ? status
    : 502;
}

async function forwardResponse(response: Response): Promise<NextResponse> {
  let data: unknown;

  try {
    data = await response.json();
  } catch {
    return jsonResponse(
      {
        success: false,
        message: "Invalid product service response",
      },
      502,
    );
  }

  if (!response.ok) {
    const message =
      typeof data === "object" &&
      data !== null &&
      "message" in data &&
      typeof data.message === "string"
        ? data.message
        : "Unable to process product request";

    return jsonResponse(
      {
        success: false,
        message,
      },
      getForwardedStatus(response.status),
    );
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
        message: "Invalid product service response",
      },
      502,
    );
  }

  return jsonResponse(data as Record<string, unknown>, response.status);
}

export async function GET(request: NextRequest, context: RouteContext) {
  const { id } = await context.params;

  if (!isValidProductId(id)) {
    return jsonResponse(
      {
        success: false,
        message: "Invalid product ID",
      },
      400,
    );
  }

  const accessToken = getAccessToken(request);

  if (!accessToken) {
    return jsonResponse(
      {
        success: false,
        message: "Authentication required",
      },
      401,
    );
  }

  const backendUrl = getBackendUrl();

  if (!backendUrl) {
    return jsonResponse(
      {
        success: false,
        message: "Server configuration error",
      },
      500,
    );
  }

  try {
    const response = await fetch(`${backendUrl}/api/v1/products/admin/${id}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });

    return await forwardResponse(response);
  } catch {
    return jsonResponse(
      {
        success: false,
        message: "Product service is unavailable",
      },
      502,
    );
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const { id } = await context.params;

  if (!isValidProductId(id)) {
    return jsonResponse(
      {
        success: false,
        message: "Invalid product ID",
      },
      400,
    );
  }

  if (!isValidOrigin(request)) {
    return jsonResponse(
      {
        success: false,
        message: "Forbidden request origin",
      },
      403,
    );
  }

  const accessToken = getAccessToken(request);

  if (!accessToken) {
    return jsonResponse(
      {
        success: false,
        message: "Authentication required",
      },
      401,
    );
  }

  const contentType = request.headers.get("content-type");

  if (
    !contentType ||
    contentType.split(";")[0].trim().toLowerCase() !== "application/json"
  ) {
    return jsonResponse(
      {
        success: false,
        message: "Content-Type must be application/json",
      },
      415,
    );
  }

  const contentLength = Number(request.headers.get("content-length"));

  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_SIZE) {
    return jsonResponse(
      {
        success: false,
        message: "Product request payload is too large",
      },
      413,
    );
  }

  let payload: unknown;

  try {
    const body = await request.text();

    if (new TextEncoder().encode(body).byteLength > MAX_BODY_SIZE) {
      return jsonResponse(
        {
          success: false,
          message: "Product request payload is too large",
        },
        413,
      );
    }

    payload = JSON.parse(body);
  } catch {
    return jsonResponse(
      {
        success: false,
        message: "Invalid JSON request body",
      },
      400,
    );
  }

  if (
    typeof payload !== "object" ||
    payload === null ||
    Array.isArray(payload)
  ) {
    return jsonResponse(
      {
        success: false,
        message: "Invalid product request body",
      },
      400,
    );
  }

  const backendUrl = getBackendUrl();

  if (!backendUrl) {
    return jsonResponse(
      {
        success: false,
        message: "Server configuration error",
      },
      500,
    );
  }

  try {
    const response = await fetch(`${backendUrl}/api/v1/products/${id}`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });

    return await forwardResponse(response);
  } catch {
    return jsonResponse(
      {
        success: false,
        message: "Product service is unavailable",
      },
      502,
    );
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const { id } = await context.params;

  if (!isValidProductId(id)) {
    return jsonResponse(
      {
        success: false,
        message: "Invalid product ID",
      },
      400,
    );
  }

  if (!isValidOrigin(request)) {
    return jsonResponse(
      {
        success: false,
        message: "Forbidden request origin",
      },
      403,
    );
  }

  const accessToken = getAccessToken(request);

  if (!accessToken) {
    return jsonResponse(
      {
        success: false,
        message: "Authentication required",
      },
      401,
    );
  }

  const backendUrl = getBackendUrl();

  if (!backendUrl) {
    return jsonResponse(
      {
        success: false,
        message: "Server configuration error",
      },
      500,
    );
  }

  try {
    const response = await fetch(`${backendUrl}/api/v1/products/${id}`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(60_000),
    });

    return await forwardResponse(response);
  } catch {
    return jsonResponse(
      {
        success: false,
        message: "Product service is unavailable",
      },
      502,
    );
  }
}
