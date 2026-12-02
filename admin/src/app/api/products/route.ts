import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const ACCESS_COOKIE = "sepy_admin_access";

const allowedStatuses = ["draft", "active", "archived"] as const;

const allowedSorts = [
  "newest",
  "oldest",
  "name-asc",
  "name-desc",
  "recently-updated",
] as const;

type ProductStatus = (typeof allowedStatuses)[number];
type ProductSort = (typeof allowedSorts)[number];

function jsonResponse(body: Record<string, unknown>, status: number) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate",
      Pragma: "no-cache",
    },
  });
}

function isOneOf<T extends string>(
  value: string,
  allowedValues: readonly T[],
): value is T {
  return allowedValues.includes(value as T);
}

export async function GET(request: NextRequest) {
  // 1. Read the access token from the HttpOnly cookie.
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

  // 2. Validate query parameters.
  const searchParams = request.nextUrl.searchParams;

  const allowedParameters = new Set([
    "search",
    "page",
    "limit",
    "status",
    "sort",
  ]);

  for (const key of searchParams.keys()) {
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

  const search = searchParams.get("search")?.trim();
  const pageValue = searchParams.get("page");
  const limitValue = searchParams.get("limit");
  const statusValue = searchParams.get("status");
  const sortValue = searchParams.get("sort");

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
      {
        success: false,
        message: "Invalid pagination parameters",
      },
      400,
    );
  }

  if (search !== undefined && (search.length < 1 || search.length > 80)) {
    return jsonResponse(
      {
        success: false,
        message: "Search must contain between 1 and 80 characters",
      },
      400,
    );
  }

  if (statusValue !== null && !isOneOf(statusValue, allowedStatuses)) {
    return jsonResponse(
      {
        success: false,
        message: "Invalid product status",
      },
      400,
    );
  }

  if (sortValue !== null && !isOneOf(sortValue, allowedSorts)) {
    return jsonResponse(
      {
        success: false,
        message: "Invalid product sort option",
      },
      400,
    );
  }

  // 3. Read the private backend URL.
  const backendUrl = process.env.BACKEND_API_URL;

  if (!backendUrl) {
    return jsonResponse(
      {
        success: false,
        message: "Backend API URL is not configured",
      },
      500,
    );
  }

  // 4. Build the validated backend query.
  const backendQuery = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });

  if (search) {
    backendQuery.set("search", search);
  }

  if (statusValue) {
    backendQuery.set("status", statusValue as ProductStatus);
  }

  if (sortValue) {
    backendQuery.set("sort", sortValue as ProductSort);
  }

  // 5. Request products from the protected Express API.
  let backendResponse: Response;

  try {
    backendResponse = await fetch(
      `${backendUrl.replace(/\/+$/, "")}/api/v1/products/admin?${backendQuery.toString()}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      },
    );
  } catch {
    return jsonResponse(
      {
        success: false,
        message: "Product service is unavailable",
      },
      502,
    );
  }

  // 6. Parse the backend response.
  let backendData: unknown;

  try {
    backendData = await backendResponse.json();
  } catch {
    return jsonResponse(
      {
        success: false,
        message: "Invalid product service response",
      },
      502,
    );
  }

  // 7. Forward safe response data without exposing authentication tokens.
  if (!backendResponse.ok) {
    const status = [400, 401, 403, 404, 422, 429].includes(
      backendResponse.status,
    )
      ? backendResponse.status
      : 502;

    return NextResponse.json(backendData, {
      status,
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
        Pragma: "no-cache",
      },
    });
  }

  return NextResponse.json(backendData, {
    status: 200,
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate",
      Pragma: "no-cache",
    },
  });
}
