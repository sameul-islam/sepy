import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const ACCESS_COOKIE = "sepy_admin_access";
const REFRESH_COOKIE = "sepy_admin_refresh";

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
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

  // 2. Read the refresh token.
  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;

  if (refreshToken && !/^[A-Za-z0-9_-]{80,100}$/.test(refreshToken)) {
    const response = jsonResponse(
      { success: false, message: "Invalid session" },
      401,
    );

    clearAuthCookies(response);

    return response;
  }

  // 3. Read server-only configuration.
  const backendUrl = process.env.BACKEND_API_URL;
  const adminUrl = process.env.ADMIN_URL;

  if (!backendUrl || !adminUrl) {
    return jsonResponse(
      { success: false, message: "Server configuration error" },
      500,
    );
  }

  // 4. Revoke the backend session.
  if (refreshToken) {
    try {
      const backendResponse = await fetch(
        `${backendUrl.replace(/\/+$/, "")}/api/v1/auth/admin/logout`,
        {
          method: "POST",
          headers: {
            Origin: new URL(adminUrl).origin,
            Cookie: `${REFRESH_COOKIE}=${refreshToken}`,
          },
          cache: "no-store",
          signal: AbortSignal.timeout(10_000),
        },
      );

      if (!backendResponse.ok) {
        return jsonResponse(
          {
            success: false,
            message: "Unable to revoke the server session. Please try again.",
          },
          502,
        );
      }
    } catch {
      return jsonResponse(
        {
          success: false,
          message: "Authentication service unavailable",
        },
        502,
      );
    }
  }

  // 5. Clear browser authentication cookies.
  const response = jsonResponse(
    {
      success: true,
      message: "Admin logged out successfully",
    },
    200,
  );

  clearAuthCookies(response);

  return response;
}
