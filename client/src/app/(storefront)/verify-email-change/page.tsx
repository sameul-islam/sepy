"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

import {
  verifyCustomerEmailChange,
  CustomerAuthError,
} from "@/lib/customer-auth";
import { useCustomerAuth } from "@/context/customer-auth-context";

type VerificationStatus = "loading" | "ready" | "success" | "error";

export default function VerifyEmailChangePage() {
  const router = useRouter();
  const { clearAuthentication } = useCustomerAuth();

  const [status, setStatus] = useState<VerificationStatus>("loading");
  const [message, setMessage] = useState("");
  const [verificationToken, setVerificationToken] = useState<string | null>(
    null,
  );
  const [canRetry, setCanRetry] = useState(false);

  const hasStarted = useRef(false);
  const redirectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (hasStarted.current) return;

    hasStarted.current = true;

    const params = new URLSearchParams(window.location.search);
    const token = params.get("token");

    // Remove the sensitive token from the browser URL.
    window.history.replaceState(null, "", "/verify-email-change");

    window.setTimeout(() => {
      if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
        setStatus("error");
        setMessage("This email change link is invalid or incomplete.");
        return;
      }

      setVerificationToken(token);
      setStatus("ready");
    }, 0);

    return () => {
      if (redirectTimer.current) {
        clearTimeout(redirectTimer.current);
      }
    };
  }, []);

  async function handleVerification() {
    if (
      !verificationToken ||
      (status !== "ready" && !(status === "error" && canRetry))
    ) {
      return;
    }

    setStatus("loading");
    setMessage("");
    setCanRetry(false);

    try {
      const response = await verifyCustomerEmailChange(verificationToken);

      // Email change revokes all existing customer sessions.
      clearAuthentication();

      setMessage(response.message);
      setStatus("success");

      redirectTimer.current = setTimeout(() => {
        router.replace("/login");
      }, 2500);
    } catch (error) {
      const retryable =
        error instanceof CustomerAuthError &&
        (error.status === 0 || error.status === 429 || error.status >= 500);

      setCanRetry(retryable);
      setStatus("error");

      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to verify your new email address. Please try again.",
      );
    }
  }

  return (
    <main className="flex min-h-[75vh] items-center justify-center bg-white px-5 pb-20 pt-32 sm:px-8 lg:pb-28 lg:pt-40">
      <section
        className="w-full max-w-130 text-center"
        aria-live="polite"
        aria-busy={status === "loading"}
      >
        <p className="mb-6 text-[10px] font-semibold uppercase tracking-[0.28em] text-[#85857e]">
          SEPY CUSTOMER ACCOUNT
        </p>

        <div className="mx-auto mb-8 flex h-20 w-20 items-center justify-center rounded-full border border-[#e5e5e0] bg-[#f7f7f5]">
          {status === "loading" ? (
            <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#d6d6d0] border-t-[#171717]" />
          ) : status === "success" ? (
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="h-8 w-8"
              aria-hidden="true"
            >
              <path
                d="M5 12.5L10 17L19 7"
                stroke="#171717"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          ) : status === "error" ? (
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="h-8 w-8"
              aria-hidden="true"
            >
              <path
                d="M12 8V13"
                stroke="#171717"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
              <circle cx="12" cy="17" r="0.8" fill="#171717" />
              <path
                d="M10.27 3.86L2.94 16.54C2.17 17.87 3.13 19.5 4.67 19.5H19.33C20.87 19.5 21.83 17.87 21.06 16.54L13.73 3.86C12.96 2.53 11.04 2.53 10.27 3.86Z"
                stroke="#171717"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
            </svg>
          ) : (
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="h-8 w-8"
              aria-hidden="true"
            >
              <path
                d="M7 12H17M12 7V17"
                stroke="#171717"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
          )}
        </div>

        <h1 className="font-display text-[42px] font-medium leading-[1.05] tracking-tight text-[#171717] sm:text-[54px]">
          {status === "loading"
            ? "Verifying your email"
            : status === "ready"
              ? "Confirm email change"
              : status === "success"
                ? "Email updated"
                : "Verification unsuccessful"}
        </h1>

        <p className="mx-auto mt-5 max-w-97.5 text-[13px] leading-7 text-[#6f6f69] sm:text-sm">
          {status === "loading"
            ? "Please wait while we securely verify your new email address."
            : status === "ready"
              ? "Confirm below to update the email address associated with your SEPY account."
              : status === "success"
                ? "Your email address has been updated successfully. For your security, please sign in again using your new email address."
                : message}
        </p>

        {status !== "loading" && (
          <div className="mt-10 flex flex-col items-center gap-4">
            {status === "ready" ? (
              <button
                type="button"
                onClick={handleVerification}
                className="inline-flex min-h-12 w-full max-w-[320px] items-center justify-center bg-[#171717] px-8 text-[11px] font-semibold uppercase tracking-[0.16em] text-white transition-colors duration-300 hover:bg-[#3a3a36] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#171717]"
              >
                Confirm Email Change
              </button>
            ) : status === "success" ? (
              <>
                <span className="inline-flex min-h-12 w-full max-w-[320px] items-center justify-center bg-[#171717] px-8 text-[11px] font-semibold uppercase tracking-[0.16em] text-white">
                  Redirecting to sign in...
                </span>

                <Link
                  href="/login"
                  className="mt-2 text-[11px] font-medium uppercase tracking-[0.14em] text-[#6f6f69] underline decoration-[#cfcfc8] underline-offset-4 transition-colors hover:text-[#171717]"
                >
                  Sign in now
                </Link>
              </>
            ) : canRetry ? (
              <button
                type="button"
                onClick={handleVerification}
                className="inline-flex min-h-12 w-full max-w-[320px] items-center justify-center bg-[#171717] px-8 text-[11px] font-semibold uppercase tracking-[0.16em] text-white transition-colors duration-300 hover:bg-[#3a3a36] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#171717]"
              >
                Try Again
              </button>
            ) : (
              <Link
                href="/account"
                className="inline-flex min-h-12 w-full max-w-[320px] items-center justify-center bg-[#171717] px-8 text-[11px] font-semibold uppercase tracking-[0.16em] text-white transition-colors duration-300 hover:bg-[#3a3a36] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#171717]"
              >
                Return to Account
              </Link>
            )}

            {status !== "success" && (
              <Link
                href="/"
                className="mt-2 text-[11px] font-medium uppercase tracking-[0.14em] text-[#6f6f69] underline decoration-[#cfcfc8] underline-offset-4 transition-colors hover:text-[#171717]"
              >
                Return to Homepage
              </Link>
            )}
          </div>
        )}

        <div className="mx-auto mt-14 h-px w-12 bg-[#deded8]" />

        <p className="mt-5 text-[10px] uppercase tracking-[0.18em] text-[#a0a099]">
          Style · Performance · You
        </p>
      </section>
    </main>
  );
}
