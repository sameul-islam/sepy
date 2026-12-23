import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const ACCESS_COOKIE = "sepy_admin_access";

const allowedLevels = [
  "division",
  "district",
  "upazila",
  "city_corporation",
  "metro_thana",
] as const;

const allowedSorts = ["name-asc", "name-desc", "sort-order"] as const;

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

  const params = request.nextUrl.searchParams;

  const allowedParameters = new Set([
    "search",
    "level",
    "parentCode",
    "isActive",
    "page",
    "limit",
    "sort",
  ]);

  for (const key of params.keys()) {
    if (!allowedParameters.has(key) || params.getAll(key).length !== 1) {
      return jsonResponse(
        { success: false, message: `Invalid parameter: ${key}` },
        400,
      );
    }
  }

  const search = params.get("search")?.trim();
  const level = params.get("level");
  const parentCode = params.get("parentCode");
  const isActive = params.get("isActive");
  const page = Number(params.get("page") ?? "1");
  const limit = Number(params.get("limit") ?? "50");
  const sort = params.get("sort") ?? "sort-order";

  if (search !== undefined && (!search || search.length > 100)) {
    return jsonResponse(
      { success: false, message: "Invalid search value" },
      400,
    );
  }

  if (
    level !== null &&
    !allowedLevels.includes(level as (typeof allowedLevels)[number])
  ) {
    return jsonResponse(
      { success: false, message: "Invalid geography level" },
      400,
    );
  }

  if (parentCode !== null && !/^[A-Za-z0-9_-]{1,32}$/.test(parentCode.trim())) {
    return jsonResponse(
      { success: false, message: "Invalid parent code" },
      400,
    );
  }

  if (isActive !== null && isActive !== "true" && isActive !== "false") {
    return jsonResponse(
      { success: false, message: "Invalid active status" },
      400,
    );
  }

  if (
    !Number.isSafeInteger(page) ||
    page < 1 ||
    page > 10_000_000 ||
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > 100
  ) {
    return jsonResponse(
      { success: false, message: "Invalid pagination parameters" },
      400,
    );
  }

  if (!allowedSorts.includes(sort as (typeof allowedSorts)[number])) {
    return jsonResponse(
      { success: false, message: "Invalid sort option" },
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
    page: String(page),
    limit: String(limit),
    sort,
  });

  if (search) query.set("search", search);
  if (level) query.set("level", level);
  if (parentCode) query.set("parentCode", parentCode.trim());
  if (isActive) query.set("isActive", isActive);

  let response: Response;

  try {
    response = await fetch(
      `${backendUrl.replace(/\/+$/, "")}/api/v1/admin/geography?${query}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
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
        : "Unable to retrieve geography records";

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
    !("areas" in data.data) ||
    !Array.isArray(data.data.areas) ||
    !("pagination" in data.data) ||
    typeof data.data.pagination !== "object" ||
    data.data.pagination === null
  ) {
    return jsonResponse(
      { success: false, message: "Invalid geography response structure" },
      502,
    );
  }

  return jsonResponse(data, 200);
}
