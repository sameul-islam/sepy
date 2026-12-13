import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const ACCESS_COOKIE = "sepy_admin_access";

type Department = "women" | "men";

function jsonResponse(body: unknown, status: number) {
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

function getBackendStatus(status: number) {
  return [400, 401, 403, 404, 409, 422].includes(status) ? status : 502;
}

async function readBackendResponse(response: Response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function getErrorMessage(data: unknown, fallback: string) {
  if (
    typeof data === "object" &&
    data !== null &&
    "message" in data &&
    typeof data.message === "string"
  ) {
    return data.message;
  }

  return fallback;
}

export async function GET(request: NextRequest) {
  const accessToken = getAccessToken(request);

  if (!accessToken) {
    return jsonResponse(
      { success: false, message: "Authentication required" },
      401,
    );
  }

  const department = request.nextUrl.searchParams.get("department");

  if (department !== "women" && department !== "men") {
    return jsonResponse({ success: false, message: "Invalid department" }, 400);
  }

  const backendUrl = process.env.BACKEND_API_URL?.replace(/\/+$/, "");

  if (!backendUrl) {
    return jsonResponse(
      { success: false, message: "Server configuration error" },
      500,
    );
  }

  let backendResponse: Response;

  try {
    backendResponse = await fetch(
      `${backendUrl}/api/v1/categories/homepage?department=${department}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: "application/json",
        },
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      },
    );
  } catch {
    return jsonResponse(
      { success: false, message: "Homepage category service unavailable" },
      502,
    );
  }

  const data = await readBackendResponse(backendResponse);

  if (!backendResponse.ok) {
    return jsonResponse(
      {
        success: false,
        message: getErrorMessage(
          data,
          "Unable to retrieve homepage categories",
        ),
      },
      getBackendStatus(backendResponse.status),
    );
  }

  if (
    typeof data !== "object" ||
    data === null ||
    !("success" in data) ||
    data.success !== true ||
    !("data" in data) ||
    !Array.isArray(data.data)
  ) {
    return jsonResponse(
      { success: false, message: "Invalid homepage category response" },
      502,
    );
  }

  return jsonResponse(data, 200);
}

export async function PUT(request: NextRequest) {
  const accessToken = getAccessToken(request);

  if (!accessToken) {
    return jsonResponse(
      { success: false, message: "Authentication required" },
      401,
    );
  }

  const backendUrl = process.env.BACKEND_API_URL?.replace(/\/+$/, "");

  if (!backendUrl) {
    return jsonResponse(
      { success: false, message: "Server configuration error" },
      500,
    );
  }

  let body: unknown;

  try {
    const rawBody = await request.text();

    if (rawBody.length > 16_384) {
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
      { success: false, message: "Invalid homepage category data" },
      400,
    );
  }

  const payload = body as Record<string, unknown>;

  if (
    (payload.department !== "women" && payload.department !== "men") ||
    !Array.isArray(payload.categoryIds) ||
    payload.categoryIds.length > 4 ||
    !payload.categoryIds.every(
      (id) => typeof id === "string" && /^[a-f\d]{24}$/i.test(id),
    ) ||
    new Set(payload.categoryIds).size !== payload.categoryIds.length
  ) {
    return jsonResponse(
      {
        success: false,
        message: "Invalid department or featured category selection",
      },
      400,
    );
  }

  const department = payload.department as Department;

  let backendResponse: Response;

  try {
    backendResponse = await fetch(`${backendUrl}/api/v1/categories/homepage`, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        department,
        categoryIds: payload.categoryIds,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return jsonResponse(
      { success: false, message: "Homepage category service unavailable" },
      502,
    );
  }

  const data = await readBackendResponse(backendResponse);

  if (!backendResponse.ok) {
    return jsonResponse(
      {
        success: false,
        message: getErrorMessage(data, "Unable to update homepage categories"),
      },
      getBackendStatus(backendResponse.status),
    );
  }

  return jsonResponse(data, backendResponse.status);
}
