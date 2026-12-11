import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const ACCESS_COOKIE = "sepy_admin_access";

type RouteContext = {
  params: Promise<{ id: string }>;
};

function jsonResponse(body: unknown, status: number) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate",
      Pragma: "no-cache",
    },
  });
}

export async function PATCH(request: NextRequest, context: RouteContext) {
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

  const { id } = await context.params;

  if (!/^[a-f\d]{24}$/i.test(id)) {
    return jsonResponse(
      { success: false, message: "Invalid category ID" },
      400,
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
      { success: false, message: "Invalid category data" },
      400,
    );
  }

  let backendResponse: Response;

  try {
    backendResponse = await fetch(
      `${backendUrl}/api/v1/categories/admin/${id}`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(body),
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      },
    );
  } catch {
    return jsonResponse(
      { success: false, message: "Category service unavailable" },
      502,
    );
  }

  let data: unknown;

  try {
    data = await backendResponse.json();
  } catch {
    return jsonResponse(
      { success: false, message: "Invalid category service response" },
      502,
    );
  }

  if (!backendResponse.ok) {
    const message =
      typeof data === "object" &&
      data !== null &&
      "message" in data &&
      typeof data.message === "string"
        ? data.message
        : "Unable to update category";

    const status = [400, 401, 403, 404, 409, 422].includes(
      backendResponse.status,
    )
      ? backendResponse.status
      : 502;

    return jsonResponse({ success: false, message }, status);
  }

  return jsonResponse(data, backendResponse.status);
}

export async function DELETE(request: NextRequest, context: RouteContext) {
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

  const { id } = await context.params;

  if (!/^[a-f\d]{24}$/i.test(id)) {
    return jsonResponse(
      { success: false, message: "Invalid category ID" },
      400,
    );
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
      `${backendUrl}/api/v1/categories/admin/${id}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: "application/json",
        },
        cache: "no-store",
        signal: AbortSignal.timeout(60_000),
      },
    );
  } catch {
    return jsonResponse(
      { success: false, message: "Category service unavailable" },
      502,
    );
  }

  let data: unknown;

  try {
    data = await backendResponse.json();
  } catch {
    return jsonResponse(
      { success: false, message: "Invalid category service response" },
      502,
    );
  }

  if (!backendResponse.ok) {
    const message =
      typeof data === "object" &&
      data !== null &&
      "message" in data &&
      typeof data.message === "string"
        ? data.message
        : "Unable to delete category";

    const status = [400, 401, 403, 404, 409, 422].includes(
      backendResponse.status,
    )
      ? backendResponse.status
      : 502;

    return jsonResponse({ success: false, message }, status);
  }

  return jsonResponse(data, backendResponse.status);
}
