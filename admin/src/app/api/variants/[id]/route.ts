import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const ACCESS_COOKIE = "sepy_admin_access";
const MAX_BODY_SIZE = 32_000;

type RouteContext = {
  params: Promise<{ id: string }>;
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

export async function PATCH(request: NextRequest, context: RouteContext) {
  if (!isValidOrigin(request)) {
    return jsonResponse(
      { success: false, message: "Forbidden request origin" },
      403,
    );
  }

  const { id } = await context.params;

  if (!/^[a-f\d]{24}$/i.test(id)) {
    return jsonResponse({ success: false, message: "Invalid variant ID" }, 400);
  }

  const accessToken = getAccessToken(request);

  if (!accessToken) {
    return jsonResponse(
      { success: false, message: "Authentication required" },
      401,
    );
  }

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

  const contentLength = Number(request.headers.get("content-length"));

  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_SIZE) {
    return jsonResponse(
      { success: false, message: "Variant payload is too large" },
      413,
    );
  }

  let body: unknown;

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
        void reader.cancel().catch(() => undefined);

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

    body = JSON.parse(bodyText);
  } catch {
    return jsonResponse(
      { success: false, message: "Invalid JSON request body" },
      400,
    );
  }

  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return jsonResponse(
      { success: false, message: "Invalid variant request body" },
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

  const timeoutSignal = AbortSignal.timeout(15_000);
  const signal = AbortSignal.any([request.signal, timeoutSignal]);

  let backendResponse: Response;

  try {
    backendResponse = await fetch(
      `${backendUrl.replace(/\/+$/, "")}/api/v1/variants/${id}`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(body),
        cache: "no-store",
        signal,
      },
    );
  } catch {
    if (request.signal.aborted) {
      return new Response(null, { status: 499 });
    }

    return jsonResponse(
      {
        success: false,
        message: timeoutSignal.aborted
          ? "Variant service request timed out"
          : "Variant service is unavailable",
      },
      timeoutSignal.aborted ? 504 : 502,
    );
  }

  let backendData: unknown;

  try {
    backendData = await backendResponse.json();
  } catch {
    return jsonResponse(
      { success: false, message: "Invalid variant service response" },
      502,
    );
  }

  if (!backendResponse.ok) {
    const status = [400, 401, 403, 404, 409, 422, 429].includes(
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
        : "Unable to update variant";

    return jsonResponse({ success: false, message }, status);
  }

  if (
    backendResponse.status !== 200 ||
    typeof backendData !== "object" ||
    backendData === null ||
    !("success" in backendData) ||
    backendData.success !== true ||
    !("data" in backendData) ||
    typeof backendData.data !== "object" ||
    backendData.data === null ||
    !("_id" in backendData.data) ||
    backendData.data._id !== id
  ) {
    return jsonResponse(
      { success: false, message: "Invalid variant update response" },
      502,
    );
  }

  return jsonResponse(
    backendData as Record<string, unknown>,
    backendResponse.status,
  );
}
