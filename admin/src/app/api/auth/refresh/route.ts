import { createHmac, hkdfSync } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const ACCESS_COOKIE = "sepy_admin_access";
const REFRESH_COOKIE = "sepy_admin_refresh";

const ACCESS_TOKEN_MAX_AGE = 15 * 60;
const REFRESH_TOKEN_MAX_AGE = 7 * 24 * 60 * 60;

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict" as const,
  path: "/",
};

function createRefreshOperationProof(token: string): string {
  const masterSecret = process.env.ADMIN_REFRESH_ENCRYPTION_KEY;

  if (!masterSecret || !/^[a-fA-F0-9]{64}$/.test(masterSecret)) {
    throw new Error("Invalid refresh operation configuration");
  }

  const masterKey = Buffer.from(masterSecret, "hex");

  const operationKey = Buffer.from(
    hkdfSync(
      "sha256",
      masterKey,
      Buffer.from("sepy-admin-auth-v1", "utf8"),
      Buffer.from("sepy/admin/refresh-operation-hmac/v1", "utf8"),
      32,
    ),
  );

  return createHmac("sha256", operationKey)
    .update("sepy-admin-refresh:v1:", "utf8")
    .update(token, "utf8")
    .digest("base64url");
}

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

function clearAuthCookies(response: NextResponse) {
  response.cookies.set(ACCESS_COOKIE, "", {
    ...cookieOptions,
    maxAge: 0,
  });

  response.cookies.set(REFRESH_COOKIE, "", {
    ...cookieOptions,
    maxAge: 0,
  });
}

export async function POST(request: NextRequest) {
  // 1. Validate Origin.
  if (!isValidOrigin(request)) {
    return jsonResponse(
      { success: false, message: "Forbidden request origin" },
      403,
    );
  }

  // 2. Read the HttpOnly refresh cookie.
  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;

  if (!refreshToken || !/^[A-Za-z0-9_-]{80,100}$/.test(refreshToken)) {
    const response = jsonResponse(
      { success: false, message: "Invalid or expired session" },
      401,
    );

    clearAuthCookies(response);

    return response;
  }

  // 3. Read server-only configuration.
  const backendUrl = process.env.BACKEND_API_URL;
  const adminUrl = process.env.ADMIN_URL;
  const refreshMasterSecret = process.env.ADMIN_REFRESH_ENCRYPTION_KEY;

  if (
    !backendUrl ||
    !adminUrl ||
    !refreshMasterSecret ||
    !/^[a-fA-F0-9]{64}$/.test(refreshMasterSecret)
  ) {
    return jsonResponse(
      { success: false, message: "Server configuration error" },
      500,
    );
  }

  // 4. Request token rotation from Express.
  let backendResponse: Response;

  try {
    backendResponse = await fetch(
      `${backendUrl.replace(/\/+$/, "")}/api/v1/auth/admin/refresh`,
      {
        method: "POST",
        headers: {
          Origin: new URL(adminUrl).origin,
          Cookie: `${REFRESH_COOKIE}=${refreshToken}`,
          "X-SEPY-Refresh-Operation": createRefreshOperationProof(refreshToken),
        },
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

  // 5. Parse the backend response.
  let backendData: unknown;

  try {
    backendData = await backendResponse.json();
  } catch {
    return jsonResponse(
      { success: false, message: "Invalid authentication response" },
      502,
    );
  }

  // 6. Handle an expired, revoked, or invalid session.
  if (!backendResponse.ok) {
    const status =
      backendResponse.status === 401
        ? 401
        : backendResponse.status === 403
          ? 403
          : 502;

    const response = jsonResponse(
      {
        success: false,
        message:
          status === 401
            ? "Your session has expired. Please log in again."
            : "Unable to refresh your session",
      },
      status,
    );

    if (status === 401) {
      clearAuthCookies(response);
    }

    return response;
  }

  // 7. Validate the successful response structure.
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

  // 8. Extract the rotated backend refresh cookie.
  const setCookies = backendResponse.headers.getSetCookie();

  const refreshCookie = setCookies.find((cookie) =>
    cookie.startsWith(`${REFRESH_COOKIE}=`),
  );

  const nextRefreshToken = refreshCookie
    ?.slice(`${REFRESH_COOKIE}=`.length)
    .split(";")[0];

  if (!nextRefreshToken || !/^[A-Za-z0-9_-]{80,100}$/.test(nextRefreshToken)) {
    return jsonResponse(
      { success: false, message: "Invalid session response" },
      502,
    );
  }

  // 9. Return the admin profile without exposing tokens.
  const response = jsonResponse(
    {
      success: true,
      message: "Admin session refreshed successfully",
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

  // 10. Rotate both browser cookies.
  response.cookies.set(ACCESS_COOKIE, accessToken, {
    ...cookieOptions,
    maxAge: ACCESS_TOKEN_MAX_AGE,
  });

  response.cookies.set(REFRESH_COOKIE, nextRefreshToken, {
    ...cookieOptions,
    maxAge: REFRESH_TOKEN_MAX_AGE,
  });

  return response;
}
