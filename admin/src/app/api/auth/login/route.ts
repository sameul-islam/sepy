import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const ACCESS_COOKIE = "sepy_admin_access";
const REFRESH_COOKIE = "sepy_admin_refresh";

const ACCESS_TOKEN_MAX_AGE = 15 * 60;
const REFRESH_TOKEN_MAX_AGE = 7 * 24 * 60 * 60;

const isProduction = process.env.NODE_ENV === "production";

const cookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: "strict" as const,
  path: "/",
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

export async function POST(request: NextRequest) {
  // 1. Validate request origin.
  if (!isValidOrigin(request)) {
    return jsonResponse(
      { success: false, message: "Forbidden request origin" },
      403,
    );
  }

  // 2. Accept JSON only.
  const contentType = request.headers.get("content-type") ?? "";

  if (!contentType.toLowerCase().startsWith("application/json")) {
    return jsonResponse(
      { success: false, message: "Content-Type must be application/json" },
      415,
    );
  }

  // 3. Reject oversized requests.
  const contentLength = Number(request.headers.get("content-length") ?? 0);

  if (contentLength > 8192) {
    return jsonResponse(
      { success: false, message: "Request body is too large" },
      413,
    );
  }

  // 4. Parse and validate the request body.
  let body: unknown;

  try {
    const rawBody = await request.text();

    if (new TextEncoder().encode(rawBody).byteLength > 8192) {
      return jsonResponse(
        { success: false, message: "Request body is too large" },
        413,
      );
    }

    body = JSON.parse(rawBody);
  } catch {
    return jsonResponse({ success: false, message: "Invalid JSON body" }, 400);
  }

  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return jsonResponse(
      { success: false, message: "Invalid request body" },
      400,
    );
  }

  const payload = body as Record<string, unknown>;

  if (
    typeof payload.email !== "string" ||
    typeof payload.password !== "string" ||
    !payload.email.trim() ||
    !payload.password ||
    payload.email.length > 254 ||
    payload.password.length > 128 ||
    Object.keys(payload).some((key) => key !== "email" && key !== "password")
  ) {
    return jsonResponse(
      { success: false, message: "Invalid email or password format" },
      400,
    );
  }

  // 5. Read server-only configuration.
  const backendUrl = process.env.BACKEND_API_URL;
  const adminUrl = process.env.ADMIN_URL;

  if (!backendUrl || !adminUrl) {
    return jsonResponse(
      { success: false, message: "Server configuration error" },
      500,
    );
  }

  // 6. Authenticate with the Express backend.
  let backendResponse: Response;

  try {
    backendResponse = await fetch(
      `${backendUrl.replace(/\/+$/, "")}/api/v1/auth/admin/login`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: new URL(adminUrl).origin,
        },
        body: JSON.stringify({
          email: payload.email.trim().toLowerCase(),
          password: payload.password,
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      },
    );
  } catch {
    return jsonResponse(
      { success: false, message: "Authentication service unavailable" },
      502,
    );
  }

  // 7. Handle backend authentication failures.
  let backendData: unknown;

  try {
    backendData = await backendResponse.json();
  } catch {
    return jsonResponse(
      { success: false, message: "Invalid authentication response" },
      502,
    );
  }

  if (!backendResponse.ok) {
    const allowedErrorStatuses = [400, 401, 403, 409, 422, 429];

    const status = allowedErrorStatuses.includes(backendResponse.status)
      ? backendResponse.status
      : 502;

    const message =
      status !== 502 &&
      typeof backendData === "object" &&
      backendData !== null &&
      "message" in backendData &&
      typeof backendData.message === "string"
        ? backendData.message
        : "Authentication failed";

    return jsonResponse({ success: false, message }, status);
  }

  // 8. Validate the successful backend response.
  if (
    typeof backendData !== "object" ||
    backendData === null ||
    !("data" in backendData)
  ) {
    return jsonResponse(
      { success: false, message: "Invalid authentication response" },
      502,
    );
  }

  const data = backendData.data;

  if (
    typeof data !== "object" ||
    data === null ||
    !("accessToken" in data) ||
    !("admin" in data)
  ) {
    return jsonResponse(
      { success: false, message: "Invalid authentication response" },
      502,
    );
  }

  const accessToken = data.accessToken;
  const admin = data.admin;

  if (
    typeof accessToken !== "string" ||
    accessToken.length > 8192 ||
    !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(accessToken) ||
    typeof admin !== "object" ||
    admin === null ||
    !("id" in admin) ||
    !("email" in admin) ||
    !("role" in admin) ||
    typeof admin.id !== "string" ||
    typeof admin.email !== "string" ||
    admin.role !== "admin"
  ) {
    return jsonResponse(
      { success: false, message: "Invalid authentication response" },
      502,
    );
  }

  // 9. Extract the backend's HttpOnly refresh cookie.
  const setCookies = backendResponse.headers.getSetCookie();

  const refreshCookie = setCookies.find((cookie) =>
    cookie.startsWith(`${REFRESH_COOKIE}=`),
  );

  const refreshToken = refreshCookie
    ?.slice(`${REFRESH_COOKIE}=`.length)
    .split(";")[0];

  if (!refreshToken || !/^[A-Za-z0-9_-]{80,100}$/.test(refreshToken)) {
    return jsonResponse(
      { success: false, message: "Invalid session response" },
      502,
    );
  }

  // 10. Return only the admin profile.
  const response = jsonResponse(
    {
      success: true,
      message: "Admin login successful",
      data: {
        admin: {
          id: admin.id,
          email: admin.email,
          role: admin.role,
        },
      },
    },
    200,
  );

  // Tokens are stored in HttpOnly cookies.
  response.cookies.set(ACCESS_COOKIE, accessToken, {
    ...cookieOptions,
    maxAge: ACCESS_TOKEN_MAX_AGE,
  });

  response.cookies.set(REFRESH_COOKIE, refreshToken, {
    ...cookieOptions,
    maxAge: REFRESH_TOKEN_MAX_AGE,
  });

  return response;
}
