import { cookies } from "next/headers";
import { redirect } from "next/navigation";

type ProtectedLayoutProps = {
  children: React.ReactNode;
};

export const dynamic = "force-dynamic";

export default async function ProtectedLayout({
  children,
}: ProtectedLayoutProps) {
  // 1. Read the HttpOnly access cookie on the server.
  const cookieStore = await cookies();

  const accessToken = cookieStore.get("sepy_admin_access")?.value;

  // 2. No access token means no authenticated access.
  if (!accessToken) {
    redirect("/login");
  }

  // 3. Read the private backend URL.
  const backendUrl = process.env.BACKEND_API_URL;

  if (!backendUrl) {
    throw new Error("Backend API URL is not configured.");
  }

  // 4. Verify the token and active session with Express.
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

  // 5. Invalid, expired or revoked sessions must not access the dashboard.
  if (response.status === 401 || response.status === 403) {
    redirect("/login");
  }

  // 6. Do not treat backend/server errors as an expired login.
  if (!response.ok) {
    throw new Error("Admin authentication service is unavailable.");
  }

  // 7. Render protected pages only after successful verification.
  return <>{children}</>;
}
