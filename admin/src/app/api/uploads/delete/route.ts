import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const ACCESS_COOKIE = "sepy_admin_access";

const UPLOAD_FOLDERS = {
  product: "sepy/products",
  category: "sepy/categories",
  activity: "sepy/activities",
} as const;

function jsonResponse(body: unknown, status: number) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate",
      Pragma: "no-cache",
    },
  });
}

function isValidOrigin(request: NextRequest): boolean {
  const adminUrl = process.env.ADMIN_URL;
  const origin = request.headers.get("origin");

  if (!adminUrl || !origin) return false;

  try {
    return new URL(origin).origin === new URL(adminUrl).origin;
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest) {
  if (!isValidOrigin(request)) {
    return jsonResponse(
      { success: false, message: "Forbidden request origin" },
      403,
    );
  }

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

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return jsonResponse(
      { success: false, message: "Invalid JSON request body" },
      400,
    );
  }

  if (
    typeof body !== "object" ||
    body === null ||
    Array.isArray(body) ||
    !("purpose" in body) ||
    !("publicId" in body)
  ) {
    return jsonResponse(
      { success: false, message: "Invalid image deletion request" },
      400,
    );
  }

  const purpose = body.purpose;
  const publicId = body.publicId;

  if (
    (purpose !== "product" &&
      purpose !== "category" &&
      purpose !== "activity") ||
    typeof publicId !== "string" ||
    !publicId.startsWith(`${UPLOAD_FOLDERS[purpose]}/`) ||
    !/^sepy\/(?:products|categories|activities)\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      publicId,
    )
  ) {
    return jsonResponse(
      { success: false, message: "Invalid image asset reference" },
      400,
    );
  }

  const backendUrl = process.env.BACKEND_API_URL;
  const adminUrl = process.env.ADMIN_URL;

  if (!backendUrl || !adminUrl) {
    return jsonResponse(
      { success: false, message: "Server configuration error" },
      500,
    );
  }

  let backendResponse: Response;

  try {
    backendResponse = await fetch(
      `${backendUrl.replace(/\/+$/, "")}/api/v1/uploads/delete`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
          Accept: "application/json",
          Origin: new URL(adminUrl).origin,
        },
        body: JSON.stringify({ purpose, publicId }),
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
      },
    );
  } catch {
    return jsonResponse(
      { success: false, message: "Image deletion service is unavailable" },
      502,
    );
  }

  let result: unknown;

  try {
    result = await backendResponse.json();
  } catch {
    return jsonResponse(
      { success: false, message: "Invalid image deletion response" },
      502,
    );
  }

  if (!backendResponse.ok) {
    const message =
      typeof result === "object" &&
      result !== null &&
      "message" in result &&
      typeof result.message === "string"
        ? result.message
        : "Unable to delete image";

    const status = [400, 401, 403, 404, 409, 422, 429].includes(
      backendResponse.status,
    )
      ? backendResponse.status
      : 502;

    return jsonResponse({ success: false, message }, status);
  }

  return jsonResponse(result, backendResponse.status);
}
