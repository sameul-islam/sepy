const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:5000/api/v1";

type ApiResponse<T> = {
  success: boolean;
  message: string;
  data: T;
};

export class CustomerAuthError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "CustomerAuthError";
  }
}

type EmptyData = Record<string, never>;

type CustomerSessionData = {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  customer: {
    id: string;
    name: string;
    email: string;
  };
};

// Reuse one in-flight refresh request across concurrent callers.
let customerSessionRefreshPromise: Promise<
  ApiResponse<CustomerSessionData>
> | null = null;

export type CustomerLoginData = {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  customer: {
    id: string;
    name: string;
    email: string;
  };
};

async function customerAuthRequest<T>(
  endpoint: string,
  payload?: Record<string, string>,
): Promise<ApiResponse<T>> {
  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: "POST",
      credentials: "include",
      cache: "no-store",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      ...(payload ? { body: JSON.stringify(payload) } : {}),
    });
  } catch {
    throw new CustomerAuthError(
      "Unable to connect to the server. Please try again.",
      0,
    );
  }

  const body: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      typeof body === "object" &&
      body !== null &&
      "message" in body &&
      typeof body.message === "string"
        ? body.message
        : "Something went wrong. Please try again.";

    throw new CustomerAuthError(message, response.status);
  }

  if (
    typeof body !== "object" ||
    body === null ||
    !("success" in body) ||
    body.success !== true ||
    !("data" in body)
  ) {
    throw new CustomerAuthError(
      "Invalid response received from the server.",
      response.status,
    );
  }

  return body as ApiResponse<T>;
}

/**
 * Register a new customer.
 */
export async function registerCustomer(input: {
  name: string;
  email: string;
  password: string;
}): Promise<ApiResponse<EmptyData>> {
  return customerAuthRequest<EmptyData>("/auth/customer/register", input);
}

/**
 * Verify customer email using the one-time verification token.
 */
export async function verifyCustomerEmail(
  token: string,
): Promise<ApiResponse<CustomerLoginData>> {
  return customerAuthRequest<CustomerLoginData>("/auth/customer/verify-email", {
    token,
  });
}

/**
 * Request another verification email.
 */
export async function resendCustomerVerification(
  email: string,
): Promise<ApiResponse<EmptyData>> {
  return customerAuthRequest<EmptyData>("/auth/customer/resend-verification", {
    email,
  });
}

/**
 * Log in an existing customer.
 */
export async function loginCustomer(input: {
  email: string;
  password: string;
}): Promise<ApiResponse<CustomerLoginData>> {
  return customerAuthRequest<CustomerLoginData>("/auth/customer/login", input);
}

/**
 * Request a customer password reset email.
 */
export async function forgotCustomerPassword(
  email: string,
): Promise<ApiResponse<EmptyData>> {
  return customerAuthRequest<EmptyData>("/auth/customer/forgot-password", {
    email,
  });
}

/**
 * Reset customer password using the one-time reset token.
 */
export async function resetCustomerPassword(input: {
  token: string;
  password: string;
}): Promise<ApiResponse<EmptyData>> {
  return customerAuthRequest<EmptyData>("/auth/customer/reset-password", input);
}

/**
 * Start Google customer authentication.
 */
export function startCustomerGoogleAuth(): void {
  window.open(`${API_BASE_URL}/auth/customer/google`, "_self");
}

/**
 * Refresh the customer session using the HttpOnly cookie.
 */
/**
 * Refresh the customer session using the HttpOnly cookie.
 * Concurrent callers share the same in-flight request.
 */
export function refreshCustomerSession(): Promise<
  ApiResponse<CustomerSessionData>
> {
  if (!customerSessionRefreshPromise) {
    customerSessionRefreshPromise = customerAuthRequest<CustomerSessionData>(
      "/auth/customer/refresh",
    ).finally(() => {
      customerSessionRefreshPromise = null;
    });
  }

  return customerSessionRefreshPromise;
}

/**
 * Log out the current customer session.
 */
export async function logoutCustomer(): Promise<ApiResponse<EmptyData>> {
  return customerAuthRequest("/auth/customer/logout");
}

/**
 * Update the authenticated customer's profile.
 */
export async function updateCustomerProfile(
  accessToken: string,
  input: { name: string },
): Promise<
  ApiResponse<{
    customer: {
      id: string;
      name: string;
      email: string;
      status: string;
      emailVerifiedAt: string | null;
      createdAt: string;
    };
  }>
> {
  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL}/auth/customer/me`, {
      method: "PATCH",
      credentials: "include",
      cache: "no-store",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(input),
    });
  } catch {
    throw new CustomerAuthError(
      "Unable to connect to the server. Please try again.",
      0,
    );
  }

  const body: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      typeof body === "object" &&
      body !== null &&
      "message" in body &&
      typeof body.message === "string"
        ? body.message
        : "Something went wrong. Please try again.";

    throw new CustomerAuthError(message, response.status);
  }

  if (
    typeof body !== "object" ||
    body === null ||
    !("success" in body) ||
    body.success !== true ||
    !("data" in body)
  ) {
    throw new CustomerAuthError(
      "Invalid response received from the server.",
      response.status,
    );
  }

  return body as ApiResponse<{
    customer: {
      id: string;
      name: string;
      email: string;
      status: string;
      emailVerifiedAt: string | null;
      createdAt: string;
    };
  }>;
}

/**
 * Change the authenticated customer's password.
 */
export async function changeCustomerPassword(
  accessToken: string,
  input: {
    currentPassword: string;
    newPassword: string;
  },
): Promise<ApiResponse<EmptyData>> {
  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL}/auth/customer/change-password`, {
      method: "POST",
      credentials: "include",
      cache: "no-store",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(input),
    });
  } catch {
    throw new CustomerAuthError(
      "Unable to connect to the server. Please try again.",
      0,
    );
  }

  const body: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      typeof body === "object" &&
      body !== null &&
      "message" in body &&
      typeof body.message === "string"
        ? body.message
        : "Something went wrong. Please try again.";

    throw new CustomerAuthError(message, response.status);
  }

  if (
    typeof body !== "object" ||
    body === null ||
    !("success" in body) ||
    body.success !== true ||
    !("data" in body)
  ) {
    throw new CustomerAuthError(
      "Invalid response received from the server.",
      response.status,
    );
  }

  return body as ApiResponse<EmptyData>;
}

/**
 * Request an email change for the authenticated customer.
 */
export async function requestCustomerEmailChange(
  accessToken: string,
  input: {
    email: string;
    currentPassword?: string;
  },
): Promise<ApiResponse<EmptyData>> {
  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL}/auth/customer/change-email`, {
      method: "POST",
      credentials: "include",
      cache: "no-store",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(input),
    });
  } catch {
    throw new CustomerAuthError(
      "Unable to connect to the server. Please try again.",
      0,
    );
  }

  const body: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      typeof body === "object" &&
      body !== null &&
      "message" in body &&
      typeof body.message === "string"
        ? body.message
        : "Something went wrong. Please try again.";

    throw new CustomerAuthError(message, response.status);
  }

  if (
    typeof body !== "object" ||
    body === null ||
    !("success" in body) ||
    body.success !== true ||
    !("data" in body)
  ) {
    throw new CustomerAuthError(
      "Invalid response received from the server.",
      response.status,
    );
  }

  return body as ApiResponse<EmptyData>;
}

/**
 * Verify a customer email change using the one-time token.
 */
export async function verifyCustomerEmailChange(
  token: string,
): Promise<ApiResponse<EmptyData>> {
  return customerAuthRequest<EmptyData>("/auth/customer/verify-email-change", {
    token,
  });
}

/**
 * Retrieve the authenticated customer's complete profile.
 */
export async function getCustomerProfile(accessToken: string): Promise<
  ApiResponse<{
    customer: {
      id: string;
      name: string;
      email: string;
      status: string;
      emailVerifiedAt: string | null;
      createdAt: string;
      authMethods: {
        password: boolean;
        google: boolean;
      };
    };
  }>
> {
  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL}/auth/customer/me`, {
      method: "GET",
      credentials: "include",
      cache: "no-store",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
    });
  } catch {
    throw new CustomerAuthError(
      "Unable to connect to the server. Please try again.",
      0,
    );
  }

  const body: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      typeof body === "object" &&
      body !== null &&
      "message" in body &&
      typeof body.message === "string"
        ? body.message
        : "Something went wrong. Please try again.";

    throw new CustomerAuthError(message, response.status);
  }

  if (
    typeof body !== "object" ||
    body === null ||
    !("success" in body) ||
    body.success !== true ||
    !("data" in body)
  ) {
    throw new CustomerAuthError(
      "Invalid response received from the server.",
      response.status,
    );
  }

  return body as ApiResponse<{
    customer: {
      id: string;
      name: string;
      email: string;
      status: string;
      emailVerifiedAt: string | null;
      createdAt: string;
      authMethods: {
        password: boolean;
        google: boolean;
      };
    };
  }>;
}

/**
 * Start Google reauthentication for the current customer.
 */
export async function startCustomerGoogleReauthentication(
  accessToken: string,
  reauthPurpose: "create_password" | "change_email" = "create_password",
): Promise<ApiResponse<{ authorizationUrl: string }>> {
  let response: Response;

  try {
    response = await fetch(
      `${API_BASE_URL}/auth/customer/google/reauth/start`,
      {
        method: "POST",
        credentials: "include",
        cache: "no-store",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ reauthPurpose }),
      },
    );
  } catch {
    throw new CustomerAuthError(
      "Unable to connect to the server. Please try again.",
      0,
    );
  }

  const body: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      typeof body === "object" &&
      body !== null &&
      "message" in body &&
      typeof body.message === "string"
        ? body.message
        : "Unable to start Google verification.";

    throw new CustomerAuthError(message, response.status);
  }

  if (
    typeof body !== "object" ||
    body === null ||
    !("success" in body) ||
    body.success !== true ||
    !("data" in body) ||
    typeof body.data !== "object" ||
    body.data === null ||
    !("authorizationUrl" in body.data) ||
    typeof body.data.authorizationUrl !== "string"
  ) {
    throw new CustomerAuthError(
      "Invalid response received from the server.",
      response.status,
    );
  }

  return body as ApiResponse<{ authorizationUrl: string }>;
}

/**
 * Create a password for a Google-authenticated customer.
 */
export async function createCustomerPassword(
  accessToken: string,
  input: { newPassword: string },
): Promise<ApiResponse<EmptyData>> {
  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL}/auth/customer/create-password`, {
      method: "POST",
      credentials: "include",
      cache: "no-store",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(input),
    });
  } catch {
    throw new CustomerAuthError(
      "Unable to connect to the server. Please try again.",
      0,
    );
  }

  const body: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      typeof body === "object" &&
      body !== null &&
      "message" in body &&
      typeof body.message === "string"
        ? body.message
        : "Unable to create your password.";

    throw new CustomerAuthError(message, response.status);
  }

  if (
    typeof body !== "object" ||
    body === null ||
    !("success" in body) ||
    body.success !== true ||
    !("data" in body)
  ) {
    throw new CustomerAuthError(
      "Invalid response received from the server.",
      response.status,
    );
  }

  return body as ApiResponse<EmptyData>;
}
