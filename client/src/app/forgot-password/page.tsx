"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";

import { forgotCustomerPassword } from "@/lib/customer-auth";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isLoading) return;

    setError("");

    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail) {
      setError("Please enter your email address.");
      return;
    }

    setIsLoading(true);

    try {
      await forgotCustomerPassword(normalizedEmail);
      setIsSubmitted(true);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Unable to process your request. Please try again.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <main className="flex flex-1 items-center justify-center bg-white px-5 py-24 sm:px-8 sm:py-28">
      <section className="w-full max-w-100">
        {!isSubmitted ? (
          <>
            <div className="mb-9 text-center">
              <h1 className="text-2xl font-bold tracking-[-0.04em] text-[#171717] md:text-3xl">
                Forgot password?
              </h1>

              <p className="mx-auto mt-4 max-w-85 text-[12px] font-medium leading-6 text-[#85857e]">
                Enter the email address associated with your SEPY account.
                We&apos;ll send you a link to reset your password.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="sepy-auth-form space-y-7">
              <div>
                <input
                  id="forgot-password-email"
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
                  className="h-10 w-full border-0 border-b border-[#dcdcd6] bg-transparent px-2 text-xs font-semibold text-[#171717] outline-none transition-colors placeholder:text-[#b0b0aa] hover:border-[#a5a59e] focus:border-[#171717] disabled:opacity-50"
                />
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
                disabled={isLoading || !email.trim()}
                className="flex h-10 w-full items-center justify-center bg-[#171717] px-5 text-[11px] font-semibold uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#353535] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isLoading ? "Sending..." : "Send reset link"}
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

            <p className="mx-auto mt-5 max-w-85 text-[13px] font-semibold leading-7 text-[#6f6f69]">
              If an account exists with this email, a password reset link will
              be sent.
            </p>

            <p className="mx-auto mt-3 max-w-85 text-[12px] font-medium leading-6 text-[#85857e]">
              Please check your inbox and follow the instructions to reset your
              password.
            </p>

            <div className="mt-9">
              <Link
                href="/login"
                className="inline-flex h-10 items-center justify-center bg-[#171717] px-8 text-[11px] font-semibold uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#353535]"
              >
                Back to sign in
              </Link>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
