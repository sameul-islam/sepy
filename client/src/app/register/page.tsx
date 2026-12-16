"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { LuEye, LuEyeOff } from "react-icons/lu";

import {
  registerCustomer,
  resendCustomerVerification,
} from "@/lib/customer-auth";

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" className="h-4.5 w-4.5" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.93c-.58 2.96-2.26 5.48-4.76 7.18l7.73 6C44.4 38.02 46.98 31.93 46.98 24.55Z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.12.76-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.87.93 7.53 2.56 10.78l7.97-6.19Z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.9-5.8l-7.73-6c-2.14 1.44-4.88 2.3-8.17 2.3-6.26 0-11.57-4.22-13.46-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z"
      />
    </svg>
  );
}

export default function RegisterPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [resendCooldown, setResendCooldown] = useState(0);
  const [isResending, setIsResending] = useState(false);
  const [resendMessage, setResendMessage] = useState("");
  const [resendError, setResendError] = useState("");

  useEffect(() => {
    if (resendCooldown <= 0) return;

    const timer = window.setInterval(() => {
      setResendCooldown((current) => Math.max(current - 1, 0));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isLoading) return;

    setError("");
    setSuccessMessage("");

    const trimmedName = name.trim();
    const normalizedEmail = email.trim().toLowerCase();

    if (!trimmedName || !normalizedEmail || !password) {
      setError("Please complete all fields.");
      return;
    }

    if (password.length < 8) {
      setError("Your password must be at least 8 characters.");
      return;
    }

    if (new TextEncoder().encode(password).length > 72) {
      setError("Your password must not exceed 72 bytes.");
      return;
    }

    setIsLoading(true);

    try {
      const response = await registerCustomer({
        name: trimmedName,
        email: normalizedEmail,
        password,
      });

      setSuccessMessage(response.message);
      setIsSubmitted(true);
      setPassword("");
      setResendCooldown(60);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Unable to create your account. Please try again.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  async function handleResendVerification() {
    if (isResending || resendCooldown > 0) return;

    setIsResending(true);
    setResendMessage("");
    setResendError("");

    try {
      const response = await resendCustomerVerification(
        email.trim().toLowerCase(),
      );

      setResendMessage(response.message);
      setResendCooldown(60);
    } catch (error) {
      setResendError(
        error instanceof Error
          ? error.message
          : "Unable to resend the verification email. Please try again.",
      );
    } finally {
      setIsResending(false);
    }
  }

  const resendCountdownText = `${Math.floor(resendCooldown / 60)
    .toString()
    .padStart(2, "0")}:${(resendCooldown % 60).toString().padStart(2, "0")}`;

  return (
    <main className="flex flex-1 items-center justify-center bg-white px-5 py-24 sm:px-8 sm:py-28">
      <section className="w-full max-w-100">
        {!isSubmitted ? (
          <>
            <div className="mb-9 text-center">
              <h1 className="text-2xl md:text-3xl font-bold tracking-[-0.04em] text-[#171717]">
                Create account
              </h1>
            </div>

            <form onSubmit={handleSubmit} className="sepy-auth-form space-y-7">
              <div>
                <input
                  id="register-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  required
                  maxLength={100}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Enter your full name"
                  disabled={isLoading}
                  className="h-10 w-full border-0 border-b border-[#dcdcd6] bg-transparent px-2 text-xs text-[#171717] font-semibold outline-none transition-colors placeholder:text-[#b0b0aa] hover:border-[#a5a59e] focus:border-[#171717] disabled:opacity-50"
                />
              </div>

              <div>
                <input
                  id="register-email"
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  maxLength={254}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="Enter your email"
                  disabled={isLoading}
                  className="h-10 w-full border-0 border-b border-[#dcdcd6] bg-transparent px-2 text-xs text-[#171717] font-semibold outline-none transition-colors placeholder:text-[#b0b0aa] hover:border-[#a5a59e] focus:border-[#171717] disabled:opacity-50"
                />
              </div>

              <div>
                <div className="relative">
                  <input
                    id="register-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Create a password"
                    disabled={isLoading}
                    className="h-10 w-full border-0 border-b border-[#dcdcd6] bg-transparent px-2 pr-10 text-xs text-[#171717] font-semibold outline-none transition-colors placeholder:text-[#b0b0aa] hover:border-[#a5a59e] focus:border-[#171717] disabled:opacity-50"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((previous) => !previous)}
                    disabled={isLoading}
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                    aria-pressed={showPassword}
                    className="absolute inset-y-0 right-0 flex w-9 items-center justify-center text-[#85857e] hover:text-[#171717]"
                  >
                    {showPassword ? (
                      <LuEyeOff size={17} />
                    ) : (
                      <LuEye size={17} />
                    )}
                  </button>
                </div>
                <p className="mt-2 text-[10px] text-[#7e7e79] font-semibold">
                  Use at least 8 characters.
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  aria-live="polite"
                  className="border border-[#e5c5c0] bg-[#fff9f8] px-4 py-2 text-xs font-semibold leading-5 text-[#a52a2a]"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={
                  isLoading || !name.trim() || !email.trim() || !password
                }
                className="flex h-10 w-full items-center justify-center bg-[#171717] px-5 text-[11px] font-semibold uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#353535] disabled:cursor-not-allowed"
              >
                {isLoading ? "Creating account..." : "Create account"}
              </button>

              <p className="text-center text-[11px] leading-6 text-[#5a5a55] font-semibold">
                By creating an account, you agree to our{" "}
                <Link
                  href="/terms"
                  className="text-black text-[12px] underline underline-offset-4 font-bold"
                >
                  Terms
                </Link>{" "}
                and{" "}
                <Link
                  href="/privacy"
                  className="text-black text-[12px] underline underline-offset-4 font-bold"
                >
                  Privacy Policy
                </Link>
                .
              </p>
            </form>

            <div className="my-7 flex items-center gap-4">
              <div className="h-px flex-1 bg-[#e8e8e4]" />
              <span className="text-[10px] text-[#999991] font-semibold">
                OR
              </span>
              <div className="h-px flex-1 bg-[#e8e8e4]" />
            </div>

            <button
              type="button"
              disabled
              title="Google sign-in is coming soon"
              aria-label="Continue with Google — coming soon"
              className="flex h-11 w-full cursor-not-allowed items-center justify-center gap-3 border border-[#e5e5e0] bg-white text-[12px] font-semibold text-[#777770] opacity-75"
            >
              <GoogleIcon />
              <span>Continue with Google</span>
            </button>

            <div className="mt-9 text-center">
              <p className="text-[12px] text-[#85857e] font-semibold">
                Already have an account?{" "}
                <Link
                  href="/login"
                  className="font-semibold text-[#171717] underline underline-offset-4 hover:text-[#666660]"
                >
                  Sign in
                </Link>
              </p>
            </div>
          </>
        ) : (
          <div className="py-8 text-center">
            <div className="mx-auto mb-7 flex h-14 w-14 items-center justify-center rounded-full border border-[#e5e5e0]">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                className="h-6 w-6"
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
            </div>

            <h1 className="text-[24px] font-semibold tracking-[-0.04em] text-[#171717]">
              Check your inbox
            </h1>

            <p className="mx-auto mt-5 max-w-85 text-[13px] leading-7 text-[#6f6f69] font-semibold">
              {successMessage}
            </p>

            <p className="mx-auto mt-3 max-w-85 text-[12px] leading-6 text-[#85857e] font-medium">
              Please check your email and follow the verification link to
              activate your account.
            </p>

            <div className="mt-8 space-y-4">
              {resendMessage && (
                <div
                  role="status"
                  aria-live="polite"
                  className="border border-[#d5e5d8] bg-[#f7fbf7] px-4 py-3 text-xs font-semibold leading-5 text-[#356b42]"
                >
                  {resendMessage}
                </div>
              )}

              {resendError && (
                <div
                  role="alert"
                  aria-live="polite"
                  className="border border-[#e5c5c0] bg-[#fff9f8] px-4 py-3 text-xs font-semibold leading-5 text-[#a52a2a]"
                >
                  {resendError}
                </div>
              )}

              <button
                type="button"
                onClick={handleResendVerification}
                disabled={isResending || resendCooldown > 0}
                className="flex h-10 w-full items-center justify-center bg-[#171717] px-5 text-[11px] font-semibold uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#353535] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {isResending
                  ? "Sending..."
                  : resendCooldown > 0
                    ? `Resend available in ${resendCountdownText}`
                    : "Resend verification email"}
              </button>

              <p className="text-center text-[11px] leading-6 text-[#85857e] font-semibold">
                Didn&apos;t receive the email? Check your spam folder or request
                another verification email.
              </p>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
