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

function getBackendStatus(status: number) {
  return [400, 401, 403, 404, 409, 422].includes(status) ? status : 502;
}

async function parseBackendResponse(response: Response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function getErrorMessage(data: unknown, fallback: string) {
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

async function validateRequest(request: NextRequest, context: RouteContext) {
  const accessToken = getAccessToken(request);

  if (!accessToken) {
    return {
      error: jsonResponse(
        { success: false, message: "Authentication required" },
        401,
      ),
    };
  }

  const { id } = await context.params;

  if (!/^[a-f\d]{24}$/i.test(id)) {
    return {
      error: jsonResponse(
        { success: false, message: "Invalid activity ID" },
        400,
      ),
    };
  }

  const backendUrl = process.env.BACKEND_API_URL?.replace(/\/+$/, "");

  if (!backendUrl) {
    return {
      error: jsonResponse(
        { success: false, message: "Server configuration error" },
        500,
      ),
    };
  }

  return {
    accessToken,
    id,
    backendUrl,
  };
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const validated = await validateRequest(request, context);

  if ("error" in validated) return validated.error;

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
    backendResponse = await fetch(
      `${validated.backendUrl}/api/v1/activities/admin/${validated.id}`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${validated.accessToken}`,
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
      { success: false, message: "Activity service unavailable" },
      502,
    );
  }

  const data = await parseBackendResponse(backendResponse);

  if (!backendResponse.ok) {
    return jsonResponse(
      {
        success: false,
        message: getErrorMessage(data, "Unable to update activity"),
      },
      getBackendStatus(backendResponse.status),
    );
  }

  return jsonResponse(data, backendResponse.status);
}

export async function POST(request: NextRequest, context: RouteContext) {
  const validated = await validateRequest(request, context);

  if ("error" in validated) return validated.error;

  let backendResponse: Response;

  try {
    backendResponse = await fetch(
      `${validated.backendUrl}/api/v1/activities/admin/${validated.id}/deactivate`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${validated.accessToken}`,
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
        message: getErrorMessage(data, "Unable to deactivate activity"),
      },
      getBackendStatus(backendResponse.status),
    );
  }

  return jsonResponse(data, backendResponse.status);
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const validated = await validateRequest(request, context);

  if ("error" in validated) return validated.error;

  let backendResponse: Response;

  try {
    backendResponse = await fetch(
      `${validated.backendUrl}/api/v1/activities/admin/${validated.id}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${validated.accessToken}`,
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
        message: getErrorMessage(data, "Unable to delete activity"),
      },
      getBackendStatus(backendResponse.status),
    );
  }

  return jsonResponse(data, backendResponse.status);
}

export async function GET(request: NextRequest, context: RouteContext) {
  const validated = await validateRequest(request, context);

  if ("error" in validated) return validated.error;

  let backendResponse: Response;

  try {
    backendResponse = await fetch(
      `${validated.backendUrl}/api/v1/activities/admin/${validated.id}/usage`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${validated.accessToken}`,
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
        message: getErrorMessage(data, "Unable to retrieve activity usage"),
      },
      getBackendStatus(backendResponse.status),
    );
  }

  return jsonResponse(data, backendResponse.status);
}
