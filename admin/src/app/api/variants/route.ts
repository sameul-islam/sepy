import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const ACCESS_COOKIE = "sepy_admin_access";
const MAX_BODY_SIZE = 100_000;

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

  if (!configuredAdminUrl || !requestOrigin) return false;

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

  // 2. Validate access token.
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

  // 3. Validate content type.
  const contentType = request.headers.get("content-type");

  if (
    !contentType ||
    contentType.split(";")[0].trim().toLowerCase() !== "application/json"
  ) {
    return jsonResponse(
      { success: false, message: "Content-Type must be application/json" },
      415,
    );
  }

  // 4. Enforce request body size.
  const contentLength = Number(request.headers.get("content-length"));

  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_SIZE) {
    return jsonResponse(
      { success: false, message: "Variant payload is too large" },
      413,
    );
  }

  // 5. Read and parse JSON safely.
  let payload: unknown;

  try {
    const reader = request.body?.getReader();

    if (!reader) {
      return jsonResponse(
        { success: false, message: "Request body is required" },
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
        void reader.cancel().catch(() => {});
        return jsonResponse(
          { success: false, message: "Variant payload is too large" },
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

    payload = JSON.parse(bodyText);
  } catch {
    if (request.signal.aborted) {
      return new Response(null, { status: 499 });
    }

    return jsonResponse(
      { success: false, message: "Invalid JSON request body" },
      400,
    );
  }

  if (
    typeof payload !== "object" ||
    payload === null ||
    Array.isArray(payload)
  ) {
    return jsonResponse(
      { success: false, message: "Invalid variant request body" },
      400,
    );
  }

  // 6. Validate essential fields before forwarding.
  const body = payload as Record<string, unknown>;

  if (
    typeof body.product !== "string" ||
    !/^[a-f\d]{24}$/i.test(body.product) ||
    typeof body.sku !== "string" ||
    typeof body.price !== "number" ||
    !Number.isFinite(body.price) ||
    body.price <= 0
  ) {
    return jsonResponse(
      { success: false, message: "Invalid variant data" },
      400,
    );
  }

  // 7. Read backend configuration.
  const backendUrl = process.env.BACKEND_API_URL;

  if (!backendUrl) {
    return jsonResponse(
      { success: false, message: "Server configuration error" },
      500,
    );
  }

  // 8. Forward to the protected Express API.
  const timeoutSignal = AbortSignal.timeout(15_000);
  const upstreamSignal = AbortSignal.any([request.signal, timeoutSignal]);

  let backendResponse: Response;

  try {
    backendResponse = await fetch(
      `${backendUrl.replace(/\/+$/, "")}/api/v1/variants`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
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
        { success: false, message: "Variant service request timed out" },
        504,
      );
    }

    return jsonResponse(
      { success: false, message: "Variant service is unavailable" },
      502,
    );
  }

  // 9. Parse backend response.
  let backendData: unknown;

  try {
    backendData = await backendResponse.json();
  } catch {
    if (request.signal.aborted) {
      return new Response(null, { status: 499 });
    }

    if (timeoutSignal.aborted) {
      return jsonResponse(
        { success: false, message: "Variant service request timed out" },
        504,
      );
    }

    if (backendResponse.ok) {
      return jsonResponse(
        { success: false, message: "Invalid variant service response" },
        502,
      );
    }

    backendData = null;
  }

  // 10. Handle backend errors.
  if (!backendResponse.ok) {
    const status = [400, 401, 403, 404, 409, 413, 422, 429].includes(
      backendResponse.status,
    )
      ? backendResponse.status
      : 502;

    const messages: Record<number, string> = {
      400: "Invalid variant data",
      401: "Your session is invalid or expired. Please log in again.",
      403: "You are not authorized to manage variants.",
      404: "The requested product or variant was not found.",
      409: "Variant data conflicts with an existing record or limit.",
      413: "Variant payload is too large.",
      422: "Variant validation failed.",
      429: "Too many requests. Please try again later.",
    };

    return jsonResponse(
      {
        success: false,
        message: messages[status] ?? "Unable to create variant",
      },
      status,
    );
  }

  // 11. Validate successful creation response.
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
      { success: false, message: "Invalid variant creation response" },
      502,
    );
  }

  return jsonResponse(backendData as Record<string, unknown>, 201);
}
