import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const ACCESS_COOKIE = "sepy_admin_access";
const UPLOAD_FOLDERS = {
  product: "sepy/products",
  category: "sepy/categories",
  activity: "sepy/activities",
} as const;

type UploadPurpose = keyof typeof UPLOAD_FOLDERS;

function jsonResponse(body: unknown, status: number) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate",
      Pragma: "no-cache",
    },
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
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

function isValidAccessToken(token: string | undefined): token is string {
  return (
    typeof token === "string" &&
    token.length <= 8192 &&
    /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)
  );
}

export async function POST(request: NextRequest) {
  // 0. Validate the upload purpose.
  let purpose: UploadPurpose = "product";

  try {
    const body: unknown = await request.json();

    if (
      !isRecord(body) ||
      Object.keys(body).some((key) => key !== "purpose") ||
      (body.purpose !== undefined &&
        body.purpose !== "product" &&
        body.purpose !== "category" &&
        body.purpose !== "activity")
    ) {
      return jsonResponse(
        {
          success: false,
          message: "Invalid upload purpose",
        },
        400,
      );
    }

    purpose =
      body.purpose === "category"
        ? "category"
        : body.purpose === "activity"
          ? "activity"
          : "product";
  } catch {
    return jsonResponse(
      {
        success: false,
        message: "Invalid upload request",
      },
      400,
    );
  }
  // 1. Validate the request origin.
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

  if (!isValidAccessToken(accessToken)) {
    return jsonResponse(
      {
        success: false,
        message: "Authentication required",
      },
      401,
    );
  }

  // 3. Read server-only configuration.
  const backendUrl = process.env.BACKEND_API_URL;
  const adminUrl = process.env.ADMIN_URL;

  if (!backendUrl || !adminUrl) {
    return jsonResponse(
      {
        success: false,
        message: "Server configuration error",
      },
      500,
    );
  }

  let adminOrigin: string;

  try {
    adminOrigin = new URL(adminUrl).origin;
  } catch {
    return jsonResponse(
      {
        success: false,
        message: "Invalid server configuration",
      },
      500,
    );
  }

  // 4. Prepare timeout and cancellation handling.
  const timeoutSignal = AbortSignal.timeout(10_000);

  const upstreamSignal = AbortSignal.any([request.signal, timeoutSignal]);

  // 5. Request a signed upload authorization from Express.
  let backendResponse: Response;

  try {
    backendResponse = await fetch(
      `${backendUrl.replace(/\/+$/, "")}/api/v1/uploads/signature`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
          Origin: adminOrigin,
        },
        body: JSON.stringify({ purpose }),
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
        {
          success: false,
          message: "Upload authorization request timed out",
        },
        504,
      );
    }

    return jsonResponse(
      {
        success: false,
        message: "Upload service is unavailable",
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
        message: "Invalid upload service response",
      },
      502,
    );
  }

  // 7. Handle backend errors safely.
  if (!backendResponse.ok) {
    const status = [400, 401, 403, 422, 429].includes(backendResponse.status)
      ? backendResponse.status
      : 502;

    const message =
      isRecord(backendData) && typeof backendData.message === "string"
        ? backendData.message
        : "Unable to authorize image upload";

    return jsonResponse(
      {
        success: false,
        message,
      },
      status,
    );
  }

  // 8. Validate the successful response envelope.
  if (
    backendResponse.status !== 200 ||
    !isRecord(backendData) ||
    backendData.success !== true ||
    !isRecord(backendData.data)
  ) {
    return jsonResponse(
      {
        success: false,
        message: "Invalid upload authorization response",
      },
      502,
    );
  }

  // 9. Validate the signature data.
  const data = backendData.data;

  if (
    typeof data.cloudName !== "string" ||
    !data.cloudName.trim() ||
    typeof data.apiKey !== "string" ||
    !data.apiKey.trim() ||
    !Number.isSafeInteger(data.timestamp) ||
    typeof data.folder !== "string" ||
    data.folder !== UPLOAD_FOLDERS[purpose] ||
    typeof data.publicId !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      data.publicId,
    ) ||
    typeof data.signature !== "string" ||
    !/^[0-9a-f]{40}$/i.test(data.signature) ||
    data.overwrite !== false
  ) {
    return jsonResponse(
      {
        success: false,
        message: "Invalid upload authorization data",
      },
      502,
    );
  }

  // 10. Return only the validated upload authorization.
  return jsonResponse(
    {
      success: true,
      message: "Upload signature generated successfully",
      data,
    },
    200,
  );
}
