import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const ACCESS_COOKIE = "sepy_admin_access";

const allowedSorts = [
  "newest",
  "oldest",
  "name-asc",
  "name-desc",
  "sort-order",
  "recently-updated",
] as const;

type ActivitySort = (typeof allowedSorts)[number];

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

function getBackendUrl(): string | null {
  const url = process.env.BACKEND_API_URL;
  return url ? url.replace(/\/+$/, "") : null;
}

async function parseBackendResponse(response: Response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function getBackendErrorMessage(data: unknown, fallback: string) {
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

function mapBackendStatus(status: number) {
  return [400, 401, 403, 404, 409, 422].includes(status) ? status : 502;
}

export async function GET(request: NextRequest) {
  const accessToken = getAccessToken(request);

  if (!accessToken) {
    return jsonResponse(
      { success: false, message: "Authentication required" },
      401,
    );
  }

  const backendUrl = getBackendUrl();

  if (!backendUrl) {
    return jsonResponse(
      { success: false, message: "Server configuration error" },
      500,
    );
  }

  const params = request.nextUrl.searchParams;

  const allowedParameters = new Set([
    "search",
    "page",
    "limit",
    "isActive",
    "sort",
  ]);

  for (const key of params.keys()) {
    if (!allowedParameters.has(key)) {
      return jsonResponse(
        {
          success: false,
          message: `Unsupported query parameter: ${key}`,
        },
        400,
      );
    }
  }

  const search = params.get("search")?.trim();
  const pageValue = params.get("page");
  const limitValue = params.get("limit");
  const activeValue = params.get("isActive");
  const sortValue = params.get("sort");

  const page = pageValue === null ? 1 : Number(pageValue);
  const limit = limitValue === null ? 12 : Number(limitValue);

  if (
    !Number.isSafeInteger(page) ||
    page < 1 ||
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > 100
  ) {
    return jsonResponse(
      { success: false, message: "Invalid pagination parameters" },
      400,
    );
  }

  if (search !== undefined && (search.length < 1 || search.length > 80)) {
    return jsonResponse(
      { success: false, message: "Invalid activity search" },
      400,
    );
  }

  if (
    activeValue !== null &&
    activeValue !== "true" &&
    activeValue !== "false"
  ) {
    return jsonResponse(
      { success: false, message: "Invalid activity status filter" },
      400,
    );
  }

  if (sortValue !== null && !allowedSorts.includes(sortValue as ActivitySort)) {
    return jsonResponse(
      { success: false, message: "Invalid activity sort option" },
      400,
    );
  }

  const query = new URLSearchParams({
    page: String(page),
    limit: String(limit),
    sort: sortValue ?? "sort-order",
  });

  if (search) query.set("search", search);
  if (activeValue !== null) query.set("isActive", activeValue);

  let backendResponse: Response;

  try {
    backendResponse = await fetch(
      `${backendUrl}/api/v1/activities/admin?${query.toString()}`,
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
      { success: false, message: "Activity service unavailable" },
      502,
    );
  }

  const data = await parseBackendResponse(backendResponse);

  if (!backendResponse.ok) {
    return jsonResponse(
      {
        success: false,
        message: getBackendErrorMessage(data, "Unable to retrieve activities"),
      },
      mapBackendStatus(backendResponse.status),
    );
  }

  if (
    typeof data !== "object" ||
    data === null ||
    !("success" in data) ||
    data.success !== true ||
    !("data" in data)
  ) {
    return jsonResponse(
      { success: false, message: "Invalid activity service response" },
      502,
    );
  }

  return jsonResponse(data, 200);
}

export async function POST(request: NextRequest) {
  const accessToken = getAccessToken(request);

  if (!accessToken) {
    return jsonResponse(
      { success: false, message: "Authentication required" },
      401,
    );
  }

  const backendUrl = getBackendUrl();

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
      { success: false, message: "Invalid activity data" },
      400,
    );
  }

  let backendResponse: Response;

  try {
    backendResponse = await fetch(`${backendUrl}/api/v1/activities/admin`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return jsonResponse(
      { success: false, message: "Activity service unavailable" },
      502,
    );
  }

  const data = await parseBackendResponse(backendResponse);

  if (!backendResponse.ok) {
    return jsonResponse(
      {
        success: false,
        message: getBackendErrorMessage(data, "Unable to create activity"),
      },
      mapBackendStatus(backendResponse.status),
    );
  }

  return jsonResponse(data, backendResponse.status);
}
