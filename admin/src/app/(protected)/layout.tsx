import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";

import AdminShell from "@/components/admin-shell";

type ProtectedLayoutProps = {
  children: React.ReactNode;
};

export const dynamic = "force-dynamic";

function getSafeReturnTo(pathname: string | null): string {
  if (
    !pathname ||
    !pathname.startsWith("/") ||
    pathname.startsWith("//") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/session/refresh")
  ) {
    return "/";
  }

  return pathname;
}

export default async function ProtectedLayout({
  children,
}: ProtectedLayoutProps) {
  // 1. Read authentication cookies.
  const cookieStore = await cookies();

  const accessToken = cookieStore.get("sepy_admin_access")?.value;
  const refreshToken = cookieStore.get("sepy_admin_refresh")?.value;

  // 2. Preserve the requested protected page.
  const requestHeaders = await headers();

  const returnTo = getSafeReturnTo(requestHeaders.get("x-sepy-pathname"));

  const recoveryUrl = `/session/refresh?returnTo=${encodeURIComponent(returnTo)}`;

  // 3. Missing access token: attempt recovery if refresh cookie exists.
  if (!accessToken) {
    if (refreshToken) {
      redirect(recoveryUrl);
    }

    redirect("/login");
  }

  // 4. Read the private backend URL.
  const backendUrl = process.env.BACKEND_API_URL;

  if (!backendUrl) {
    throw new Error("Backend API URL is not configured.");
  }

  // 5. Verify access token and active session with Express.
  let response: Response;

  try {
    response = await fetch(
      `${backendUrl.replace(/\/+$/, "")}/api/v1/auth/admin/session`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      },
    );
  } catch {
    throw new Error("Unable to verify the admin session. Please try again.");
  }

  // 6. Expired or invalid access token: attempt refresh.
  if (response.status === 401) {
    if (refreshToken) {
      redirect(recoveryUrl);
    }

    redirect("/login");
  }

  // 7. Forbidden sessions must not access protected pages.
  if (response.status === 403) {
    redirect("/login");
  }

  // 8. Backend errors must not be treated as expired sessions.
  if (!response.ok) {
    throw new Error("Admin authentication service is unavailable.");
  }

  // 9. Render protected pages only after successful verification.
  return <AdminShell>{children}</AdminShell>;
}
