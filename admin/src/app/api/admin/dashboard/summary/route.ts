import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const ACCESS_COOKIE = "sepy_admin_access";

function jsonResponse(body: Record<string, unknown>, status: number) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate",
      Pragma: "no-cache",
    },
  });
}

export async function GET(request: NextRequest) {
  // 1. Read and validate the HttpOnly access cookie.
  const accessToken = request.cookies.get(ACCESS_COOKIE)?.value;

  if (
    !accessToken ||
    accessToken.length > 8192 ||
    !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(accessToken)
  ) {
    return jsonResponse(
      {
        success: false,
        message: "Authentication required",
      },
      401,
    );
  }

  // 2. Read server-only backend configuration.
  const backendUrl = process.env.BACKEND_API_URL;

  if (!backendUrl) {
    return jsonResponse(
      {
        success: false,
        message: "Server configuration error",
      },
      500,
    );
  }

  // 3. Request dashboard summary from the protected Express API.
  const timeoutSignal = AbortSignal.timeout(10_000);
  const upstreamSignal = AbortSignal.any([request.signal, timeoutSignal]);

  let backendResponse: Response;

  try {
    backendResponse = await fetch(
      `${backendUrl.replace(/\/+$/, "")}/api/v1/admin/dashboard/summary`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        cache: "no-store",
        signal: upstreamSignal,
      },
    );
  } catch {
    if (request.signal.aborted) {
      return new Response(null, { status: 499 });
    }

    if (timeoutSignal.aborted) {
      return jsonResponse(
        {
          success: false,
          message: "Dashboard service request timed out",
        },
        504,
      );
    }

    return jsonResponse(
      {
        success: false,
        message: "Dashboard service is unavailable",
      },
      502,
    );
  }

  // 4. Parse the backend response.
  let backendData: unknown;

  try {
    backendData = await backendResponse.json();
  } catch {
    if (request.signal.aborted) {
      return new Response(null, { status: 499 });
    }

    if (timeoutSignal.aborted) {
      return jsonResponse(
        {
          success: false,
          message: "Dashboard service request timed out",
        },
        504,
      );
    }

    return jsonResponse(
      {
        success: false,
        message: "Invalid dashboard service response",
      },
      502,
    );
  }

  // 5. Forward expected errors without exposing internal server errors.
  if (!backendResponse.ok) {
    const status = [400, 401, 403, 404, 422, 429].includes(
      backendResponse.status,
    )
      ? backendResponse.status
      : 502;

    const message =
      typeof backendData === "object" &&
      backendData !== null &&
      "message" in backendData &&
      typeof backendData.message === "string"
        ? backendData.message
        : "Unable to retrieve dashboard summary";

    return jsonResponse(
      {
        success: false,
        message,
      },
      status,
    );
  }

  // 6. Validate the successful response structure.
  if (
    typeof backendData !== "object" ||
    backendData === null ||
    !("success" in backendData) ||
    backendData.success !== true ||
    !("data" in backendData) ||
    typeof backendData.data !== "object" ||
    backendData.data === null ||
    Array.isArray(backendData.data)
  ) {
    return jsonResponse(
      {
        success: false,
        message: "Invalid dashboard service response",
      },
      502,
    );
  }

  // 7. Return dashboard data without caching.
  return jsonResponse(backendData as Record<string, unknown>, 200);
}
