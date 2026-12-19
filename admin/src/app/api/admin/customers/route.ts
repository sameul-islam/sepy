import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const ACCESS_COOKIE = "sepy_admin_access";

const allowedStatuses = [
  "pending_verification",
  "active",
  "suspended",
] as const;

const allowedSorts = [
  "newest",
  "oldest",
  "name-asc",
  "name-desc",
  "recently-updated",
] as const;

function jsonResponse(body: unknown, status: number) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate",
      Pragma: "no-cache",
    },
  });
}

export async function GET(request: NextRequest) {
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

  const params = request.nextUrl.searchParams;

  const allowedParameters = new Set([
    "search",
    "page",
    "limit",
    "status",
    "sort",
  ]);

  for (const key of params.keys()) {
    if (!allowedParameters.has(key)) {
      return jsonResponse(
        { success: false, message: `Unsupported parameter: ${key}` },
        400,
      );
    }
  }

  const search = params.get("search")?.trim();
  const page = params.get("page") ?? "1";
  const limit = params.get("limit") ?? "12";
  const status = params.get("status");
  const sort = params.get("sort") ?? "newest";

  const pageNumber = Number(page);
  const limitNumber = Number(limit);

  if (
    !Number.isSafeInteger(pageNumber) ||
    pageNumber < 1 ||
    !Number.isSafeInteger(limitNumber) ||
    limitNumber < 1 ||
    limitNumber > 100
  ) {
    return jsonResponse(
      { success: false, message: "Invalid pagination parameters" },
      400,
    );
  }

  if (search !== undefined && (search.length < 1 || search.length > 80)) {
    return jsonResponse(
      { success: false, message: "Invalid customer search" },
      400,
    );
  }

  if (
    status !== null &&
    !allowedStatuses.includes(status as (typeof allowedStatuses)[number])
  ) {
    return jsonResponse(
      { success: false, message: "Invalid customer status" },
      400,
    );
  }

  if (!allowedSorts.includes(sort as (typeof allowedSorts)[number])) {
    return jsonResponse(
      { success: false, message: "Invalid customer sort option" },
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

  const query = new URLSearchParams({
    page: String(pageNumber),
    limit: String(limitNumber),
    sort,
  });

  if (search) query.set("search", search);
  if (status) query.set("status", status);

  let response: Response;

  try {
    response = await fetch(
      `${backendUrl.replace(/\/+$/, "")}/api/v1/admin/customers?${query}`,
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
    const safeStatus = [400, 401, 403, 404, 409, 422, 429].includes(
      response.status,
    )
      ? response.status
      : 502;

    const message =
      typeof data === "object" &&
      data !== null &&
      "message" in data &&
      typeof data.message === "string"
        ? data.message
        : "Unable to retrieve customers";

    return jsonResponse({ success: false, message }, safeStatus);
  }

  if (
    typeof data !== "object" ||
    data === null ||
    !("success" in data) ||
    data.success !== true ||
    !("data" in data) ||
    typeof data.data !== "object" ||
    data.data === null ||
    !("customers" in data.data) ||
    !Array.isArray(data.data.customers) ||
    !("pagination" in data.data)
  ) {
    return jsonResponse(
      { success: false, message: "Invalid customer response structure" },
      502,
    );
  }

  return jsonResponse(data, 200);
}
