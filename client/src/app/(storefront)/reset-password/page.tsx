"use client";

import { Suspense, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { LuEye, LuEyeOff } from "react-icons/lu";

import { resetCustomerPassword } from "@/lib/customer-auth";

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const token = searchParams.get("token") ?? "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [error, setError] = useState("");

  const isValidToken = /^[A-Za-z0-9_-]{43}$/.test(token);

  useEffect(() => {
    if (!isSuccess) return;

    const timeout = window.setTimeout(() => {
      router.replace("/login");
    }, 2500);

    return () => window.clearTimeout(timeout);
  }, [isSuccess, router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isLoading) return;

    setError("");

    if (!isValidToken) {
      setError("This password reset link is invalid or expired.");
      return;
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    if (new TextEncoder().encode(password).length > 72) {
      setError("Password must not exceed 72 bytes.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setIsLoading(true);

    try {
      await resetCustomerPassword({ token, password });
      setIsSuccess(true);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Unable to reset your password. Please try again.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  if (!isValidToken) {
    return (
      <div className="py-8 text-center">
        <h1 className="text-2xl font-bold tracking-[-0.04em] text-[#171717]">
          Invalid reset link
        </h1>

        <p className="mx-auto mt-5 max-w-85 text-[12px] font-medium leading-6 text-[#85857e]">
          This password reset link is invalid or may have expired. Please
          request a new reset link.
        </p>

        <Link
          href="/forgot-password"
          className="mt-9 inline-flex h-10 items-center justify-center bg-[#171717] px-8 text-[11px] font-semibold uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#353535]"
        >
          Request new link
        </Link>
      </div>
    );
  }

  if (isSuccess) {
    return (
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

        <h1 className="text-2xl font-bold tracking-[-0.04em] text-[#171717]">
          Password updated
        </h1>

        <p className="mx-auto mt-5 max-w-85 text-[12px] font-medium leading-6 text-[#85857e]">
          Your password has been reset successfully. You can now sign in using
          your new password.
        </p>

        <p className="mt-7 text-[11px] font-semibold text-[#85857e]">
          Redirecting you to sign in...
        </p>

        <Link
          href="/login"
          className="mt-5 inline-block text-[12px] font-semibold text-[#171717] underline underline-offset-4"
        >
          Sign in now
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className="mb-9 text-center">
        <h1 className="text-2xl font-bold tracking-[-0.04em] text-[#171717] md:text-3xl">
          Reset your password
        </h1>

        <p className="mx-auto mt-4 max-w-85 text-[12px] font-medium leading-6 text-[#85857e]">
          Choose a new password for your SEPY account.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="sepy-auth-form space-y-7">
        <div className="relative">
          <input
            id="reset-password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={72}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="New password"
            disabled={isLoading}
            className="h-10 w-full border-0 border-b border-[#dcdcd6] bg-transparent px-2 pr-10 text-xs font-semibold text-[#171717] outline-none transition-colors placeholder:text-[#b0b0aa] hover:border-[#a5a59e] focus:border-[#171717] disabled:opacity-50"
          />

          <button
            type="button"
            onClick={() => setShowPassword((value) => !value)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-[#85857e] transition-colors hover:text-[#171717]"
          >
            {showPassword ? <LuEyeOff size={16} /> : <LuEye size={16} />}
          </button>
        </div>

        <div className="relative">
          <input
            id="confirm-reset-password"
            name="confirmPassword"
            type={showConfirmPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={72}
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            placeholder="Confirm new password"
            disabled={isLoading}
            className="h-10 w-full border-0 border-b border-[#dcdcd6] bg-transparent px-2 pr-10 text-xs font-semibold text-[#171717] outline-none transition-colors placeholder:text-[#b0b0aa] hover:border-[#a5a59e] focus:border-[#171717] disabled:opacity-50"
          />

          <button
            type="button"
            onClick={() => setShowConfirmPassword((value) => !value)}
            aria-label={
              showConfirmPassword
                ? "Hide confirm password"
                : "Show confirm password"
            }
            className="absolute right-2 top-1/2 -translate-y-1/2 text-[#85857e] transition-colors hover:text-[#171717]"
          >
            {showConfirmPassword ? <LuEyeOff size={16} /> : <LuEye size={16} />}
          </button>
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
          disabled={isLoading || !password || !confirmPassword}
          className="flex h-10 w-full items-center justify-center bg-[#171717] px-5 text-[11px] font-semibold uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#353535] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isLoading ? "Updating..." : "Update password"}
        </button>
      </form>

      <div className="mt-9 text-center">
        <Link
          href="/login"
          className="text-[12px] font-semibold text-[#171717] underline underline-offset-4 transition-colors hover:text-[#666660]"
        >
          Back to sign in
        </Link>
      </div>
    </>
  );
}

export default function ResetPasswordPage() {
  return (
    <main className="flex flex-1 items-center justify-center bg-white px-5 py-24 sm:px-8 sm:py-28">
      <section className="w-full max-w-100">
        <Suspense
          fallback={
            <div className="py-12 text-center text-xs font-semibold text-[#85857e]">
              Loading...
            </div>
          }
        >
          <ResetPasswordForm />
        </Suspense>
      </section>
    </main>
  );
}
