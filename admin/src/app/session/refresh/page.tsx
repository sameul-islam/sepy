"use client";

import { useEffect, useState } from "react";

type RefreshState = "refreshing" | "failed";

function getSafeReturnTo(): string {
  const returnTo = new URLSearchParams(window.location.search).get("returnTo");

  if (
    !returnTo ||
    !returnTo.startsWith("/") ||
    returnTo.startsWith("//") ||
    returnTo.startsWith("/session/refresh")
  ) {
    return "/";
  }

  return returnTo;
}

export default function SessionRefreshPage() {
  const [state, setState] = useState<RefreshState>("refreshing");

  useEffect(() => {
    let cancelled = false;

    async function restoreSession() {
      try {
        const response = await fetch("/api/auth/refresh", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({}),
          credentials: "same-origin",
          cache: "no-store",
        });

        if (cancelled) return;

        if (response.status === 401) {
          window.location.replace("/login");
          return;
        }

        if (!response.ok) {
          throw new Error("Session refresh failed");
        }

        const data: unknown = await response.json();

        if (
          typeof data !== "object" ||
          data === null ||
          !("success" in data) ||
          data.success !== true
        ) {
          throw new Error("Invalid refresh response");
        }

        if (!cancelled) {
          window.location.replace(getSafeReturnTo());
        }
      } catch {
        if (!cancelled) {
          setState("failed");
        }
      }
    }

    void restoreSession();

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center bg-white px-5">
      <div className="w-full max-w-sm text-center">
        {state === "refreshing" ? (
          <>
            <div
              className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[#e5e5e0] border-t-[#171717]"
              aria-label="Loading"
            />

            <h1 className="mt-6 text-lg font-bold tracking-tight">
              Restoring your session
            </h1>

            <p className="mt-2 text-sm leading-6 text-[#85857e]">
              Please wait while we securely verify your admin session.
            </p>
          </>
        ) : (
          <>
            <h1 className="text-lg font-bold tracking-tight">
              Unable to restore your session
            </h1>

            <p className="mt-2 text-sm leading-6 text-[#85857e]">
              Your authentication service may be temporarily unavailable. Please
              try again.
            </p>

            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 inline-flex items-center justify-center border border-[#171717] bg-[#171717] px-6 py-3 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#333333]"
            >
              Try again
            </button>
          </>
        )}
      </div>
    </main>
  );
}
