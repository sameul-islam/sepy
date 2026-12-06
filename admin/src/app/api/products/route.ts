import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const ACCESS_COOKIE = "sepy_admin_access";

const allowedStatuses = ["draft", "active", "archived"] as const;
const allowedInventories = ["low-stock", "out-of-stock"] as const;

const allowedSorts = [
  "newest",
  "oldest",
  "name-asc",
  "name-desc",
  "recently-updated",
] as const;

type ProductStatus = (typeof allowedStatuses)[number];
type ProductInventory = (typeof allowedInventories)[number];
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
    "inventory",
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
  const inventoryValue = searchParams.get("inventory");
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

  if (inventoryValue !== null && !isOneOf(inventoryValue, allowedInventories)) {
    return jsonResponse(
      {
        success: false,
        message: "Invalid inventory filter",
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

  if (inventoryValue) {
    backendQuery.set("inventory", inventoryValue as ProductInventory);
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

function getClientDisconnectResponse(request: NextRequest): Response | null {
  if (!request.signal.aborted) {
    return null;
  }

  return new Response(null, { status: 499 });
}

function getUpstreamAbortResponse(
  request: NextRequest,
  timeoutSignal: AbortSignal,
): Response | null {
  if (request.signal.aborted) {
    return new Response(null, { status: 499 });
  }

  if (timeoutSignal.aborted) {
    return jsonResponse(
      {
        success: false,
        message: "Product service request timed out",
      },
      504,
    );
  }

  return null;
}

export async function POST(request: NextRequest) {
  // 1. Validate the request origin to protect against cross-site requests.
  if (!isValidOrigin(request)) {
    return jsonResponse(
      {
        success: false,
        message: "Forbidden request origin",
      },
      403,
    );
  }

  // 2. Read the access token from the HttpOnly cookie.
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

  // 3. Validate the content type.
  const contentType = request.headers.get("content-type");

  if (
    !contentType ||
    contentType.split(";")[0].trim().toLowerCase() !== "application/json"
  ) {
    return jsonResponse(
      {
        success: false,
        message: "Content-Type must be application/json",
      },
      415,
    );
  }

  // 4. Reject unusually large request bodies.
  const contentLength = Number(request.headers.get("content-length"));

  if (Number.isFinite(contentLength) && contentLength > 2_000_000) {
    return jsonResponse(
      {
        success: false,
        message: "Product request payload is too large",
      },
      413,
    );
  }

  // 5. Read and parse the product payload with a strict body size limit.
  const MAX_BODY_SIZE = 2_000_000;

  let productPayload: unknown;

  try {
    const reader = request.body?.getReader();

    if (!reader) {
      return jsonResponse(
        {
          success: false,
          message: "Request body is required",
        },
        400,
      );
    }

    const chunks: Uint8Array[] = [];
    let totalBytes = 0;

    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      totalBytes += value.byteLength;

      if (totalBytes > MAX_BODY_SIZE) {
        try {
          void reader.cancel().catch(() => {
            // Ignore cancellation errors and preserve the correct 413 response.
          });
        } catch {
          // Ignore synchronous cancellation errors as well.
        }

        return jsonResponse(
          {
            success: false,
            message: "Product request payload is too large",
          },
          413,
        );
      }

      chunks.push(value);
    }

    const bodyBytes = new Uint8Array(totalBytes);
    let offset = 0;

    for (const chunk of chunks) {
      bodyBytes.set(chunk, offset);
      offset += chunk.byteLength;
    }

    const bodyText = new TextDecoder("utf-8", {
      fatal: true,
    }).decode(bodyBytes);

    productPayload = JSON.parse(bodyText);
  } catch {
    const abortResponse = getClientDisconnectResponse(request);

    if (abortResponse) {
      return abortResponse;
    }

    return jsonResponse(
      {
        success: false,
        message: "Invalid JSON request body",
      },
      400,
    );
  }

  if (
    typeof productPayload !== "object" ||
    productPayload === null ||
    Array.isArray(productPayload)
  ) {
    return jsonResponse(
      {
        success: false,
        message: "Invalid product request body",
      },
      400,
    );
  }

  // 6. Read server-only backend configuration.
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

  // 7. Forward the request to the protected Express API.
  const upstreamTimeoutSignal = AbortSignal.timeout(15_000);

  const upstreamSignal = AbortSignal.any([
    request.signal,
    upstreamTimeoutSignal,
  ]);

  let backendResponse: Response;

  try {
    backendResponse = await fetch(
      `${backendUrl.replace(/\/+$/, "")}/api/v1/products`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(productPayload),
        cache: "no-store",
        signal: upstreamSignal,
      },
    );
  } catch {
    const abortResponse = getUpstreamAbortResponse(
      request,
      upstreamTimeoutSignal,
    );

    if (abortResponse) {
      return abortResponse;
    }

    return jsonResponse(
      {
        success: false,
        message: "Product service is unavailable",
      },
      502,
    );
  }

  // 8. Parse the backend response.
  let backendData: unknown;

  try {
    backendData = await backendResponse.json();
  } catch {
    const abortResponse = getUpstreamAbortResponse(
      request,
      upstreamTimeoutSignal,
    );

    if (abortResponse) {
      return abortResponse;
    }

    if (backendResponse.ok) {
      return jsonResponse(
        {
          success: false,
          message: "Invalid product service response",
        },
        502,
      );
    }

    // Preserve the upstream HTTP status even when its error body is not JSON.
    backendData = null;
  }

  // 9. Handle backend errors without exposing internal server details.
  if (!backendResponse.ok) {
    const status = [400, 401, 403, 404, 409, 413, 422, 429].includes(
      backendResponse.status,
    )
      ? backendResponse.status
      : 502;

    const errorMessages: Record<number, string> = {
      400: "Invalid product data. Please review your information.",
      401: "Your session is invalid or expired. Please log in again.",
      403: "You are not authorized to create products.",
      404: "The requested resource was not found.",
      409: "A product or variant with conflicting data already exists.",
      413: "Product request payload is too large.",
      422: "Product validation failed. Please review your information.",
      429: "Too many requests. Please try again later.",
    };

    const message = errorMessages[status] ?? "Unable to create product";

    return jsonResponse(
      {
        success: false,
        message,
      },
      status,
    );
  }

  // 10. Validate the successful backend response.
  if (
    backendResponse.status !== 201 ||
    typeof backendData !== "object" ||
    backendData === null ||
    !("success" in backendData) ||
    backendData.success !== true ||
    !("data" in backendData) ||
    typeof backendData.data !== "object" ||
    backendData.data === null ||
    !("_id" in backendData.data) ||
    typeof backendData.data._id !== "string" ||
    !/^[a-f\d]{24}$/i.test(backendData.data._id)
  ) {
    return jsonResponse(
      {
        success: false,
        message: "Invalid product creation response",
      },
      502,
    );
  }

  // 11. Return the created product response.
  return jsonResponse(
    backendData as Record<string, unknown>,
    backendResponse.status,
  );
}
