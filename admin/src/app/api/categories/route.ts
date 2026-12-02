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
      { success: false, message: "Authentication required" },
      401,
    );
  }

  // 2. Read server-only backend configuration.
  const backendUrl = process.env.BACKEND_API_URL;

  if (!backendUrl) {
    return jsonResponse(
      { success: false, message: "Server configuration error" },
      500,
    );
  }

  // 3. Request active categories from the protected backend endpoint.
  const url = new URL(
    `${backendUrl.replace(/\/+$/, "")}/api/v1/categories/admin`,
  );

  url.searchParams.set("isActive", "true");
  url.searchParams.set("page", "1");
  url.searchParams.set("limit", "100");
  url.searchParams.set("sort", "name-asc");

  let backendResponse: Response;

  try {
    backendResponse = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return jsonResponse(
      { success: false, message: "Category service unavailable" },
      502,
    );
  }

  // 4. Parse the backend response.
  let backendData: unknown;

  try {
    backendData = await backendResponse.json();
  } catch {
    return jsonResponse(
      { success: false, message: "Invalid category service response" },
      502,
    );
  }

  // 5. Preserve expected client error statuses.
  if (!backendResponse.ok) {
    const status = [400, 401, 403, 422].includes(backendResponse.status)
      ? backendResponse.status
      : 502;

    const message =
      typeof backendData === "object" &&
      backendData !== null &&
      "message" in backendData &&
      typeof backendData.message === "string"
        ? backendData.message
        : "Unable to retrieve categories";

    return jsonResponse({ success: false, message }, status);
  }

  // 6. Validate the successful response structure.
  if (
    typeof backendData !== "object" ||
    backendData === null ||
    !("success" in backendData) ||
    backendData.success !== true ||
    !("data" in backendData)
  ) {
    return jsonResponse(
      { success: false, message: "Invalid category service response" },
      502,
    );
  }

  const data = backendData.data;

  if (
    typeof data !== "object" ||
    data === null ||
    !("categories" in data) ||
    !Array.isArray(data.categories)
  ) {
    return jsonResponse(
      { success: false, message: "Invalid category data" },
      502,
    );
  }

  // 7. Return the category response without caching.
  return jsonResponse(backendData as Record<string, unknown>, 200);
}
