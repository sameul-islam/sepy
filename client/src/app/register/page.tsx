"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import { LuEye, LuEyeOff, LuArrowRight } from "react-icons/lu";

import { registerCustomer } from "@/lib/customer-auth";

export default function RegisterPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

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

  return (
    <main className="flex flex-1 items-center justify-center bg-white px-5 pb-20 pt-32 sm:px-8 sm:pt-36 lg:pb-28 lg:pt-40">
      <section className="w-full max-w-115">
        {/* Brand */}
        <div className="mb-10 flex flex-col items-center">
          <Link href="/" aria-label="SEPY homepage">
            <Image
              src="/images/brand/sepy-symbol.png"
              alt="SEPY"
              width={240}
              height={60}
              priority
              className="h-auto w-24"
            />
          </Link>

          <div className="mt-5 h-px w-12 bg-[#deded8]" />

          <p className="mt-4 text-[10px] font-semibold uppercase tracking-[0.25em] text-[#85857e]">
            SEPY CUSTOMER ACCOUNT
          </p>
        </div>

        {!isSubmitted ? (
          <>
            {/* Heading */}
            <div className="mb-9 text-center">
              <h1 className="font-display text-[46px] font-medium leading-[1.05] tracking-[-0.035em] text-[#171717] sm:text-[54px]">
                Create your account
              </h1>

              <p className="mx-auto mt-4 max-w-85 text-[13px] leading-7 text-[#85857e]">
                Join SEPY and enjoy a more personal shopping experience.
              </p>
            </div>

            {/* Registration Form */}
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Name */}
              <div>
                <label
                  htmlFor="name"
                  className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5f5f5a]"
                >
                  Full name
                </label>

                <input
                  id="name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  required
                  maxLength={100}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Enter your full name"
                  disabled={isLoading}
                  className="h-13 w-full border border-[#e5e5e0] bg-white px-4 text-[13px] text-[#171717] outline-none transition-colors placeholder:text-[#a1a19a] hover:border-[#cfcfc8] focus:border-[#171717] disabled:cursor-not-allowed disabled:bg-[#f7f7f5]"
                />
              </div>

              {/* Email */}
              <div>
                <label
                  htmlFor="email"
                  className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5f5f5a]"
                >
                  Email address
                </label>

                <input
                  id="email"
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
                  placeholder="Enter your email address"
                  disabled={isLoading}
                  className="h-13 w-full border border-[#e5e5e0] bg-white px-4 text-[13px] text-[#171717] outline-none transition-colors placeholder:text-[#a1a19a] hover:border-[#cfcfc8] focus:border-[#171717] disabled:cursor-not-allowed disabled:bg-[#f7f7f5]"
                />
              </div>

              {/* Password */}
              <div>
                <label
                  htmlFor="password"
                  className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5f5f5a]"
                >
                  Password
                </label>

                <div className="relative">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Create a password"
                    disabled={isLoading}
                    className="h-13 w-full border border-[#e5e5e0] bg-white px-4 pr-12 text-[13px] text-[#171717] outline-none transition-colors placeholder:text-[#a1a19a] hover:border-[#cfcfc8] focus:border-[#171717] disabled:cursor-not-allowed disabled:bg-[#f7f7f5]"
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword((previous) => !previous)}
                    disabled={isLoading}
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                    aria-pressed={showPassword}
                    className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-[#85857e] transition-colors hover:text-[#171717] disabled:cursor-not-allowed"
                  >
                    {showPassword ? (
                      <LuEyeOff size={17} strokeWidth={1.6} />
                    ) : (
                      <LuEye size={17} strokeWidth={1.6} />
                    )}
                  </button>
                </div>

                <p className="mt-2 text-[11px] leading-5 text-[#999991]">
                  Use at least 8 characters.
                </p>
              </div>

              {/* Error */}
              {error && (
                <div
                  role="alert"
                  aria-live="polite"
                  className="border border-[#e5c5c0] bg-[#fff9f8] px-4 py-3 text-[12px] leading-5 text-[#a52a2a]"
                >
                  {error}
                </div>
              )}

              {/* Submit */}
              <button
                type="submit"
                disabled={
                  isLoading || !name.trim() || !email.trim() || !password
                }
                className="group flex h-13 w-full items-center justify-between bg-[#171717] px-5 text-white transition-colors duration-300 hover:bg-[#353535] disabled:cursor-not-allowed disabled:bg-[#85857e]"
              >
                <span className="text-[11px] font-semibold uppercase tracking-[0.17em]">
                  {isLoading ? "Creating your account..." : "Create account"}
                </span>

                {isLoading ? (
                  <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                ) : (
                  <LuArrowRight
                    size={18}
                    strokeWidth={1.5}
                    className="transition-transform duration-300 group-hover:translate-x-1"
                  />
                )}
              </button>

              <p className="text-center text-[11px] leading-6 text-[#999991]">
                By creating an account, you agree to our{" "}
                <Link
                  href="/terms"
                  className="text-[#171717] underline underline-offset-4"
                >
                  Terms
                </Link>{" "}
                and{" "}
                <Link
                  href="/privacy"
                  className="text-[#171717] underline underline-offset-4"
                >
                  Privacy Policy
                </Link>
                .
              </p>
            </form>

            {/* Login Link */}
            <div className="mt-9 border-t border-[#e5e5e0] pt-7 text-center">
              <p className="text-[13px] text-[#85857e]">
                Already have an account?{" "}
                <Link
                  href="/login"
                  className="font-semibold text-[#171717] underline decoration-[#cfcfc8] underline-offset-4 transition-colors hover:decoration-[#171717]"
                >
                  Sign in
                </Link>
              </p>
            </div>
          </>
        ) : (
          /* Registration Success */
          <div className="py-5 text-center">
            <div className="mx-auto mb-8 flex h-20 w-20 items-center justify-center rounded-full border border-[#e5e5e0] bg-[#f7f7f5]">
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
            </div>

            <h1 className="font-display text-[46px] font-medium leading-[1.05] tracking-[-0.035em] text-[#171717] sm:text-[54px]">
              Check your inbox
            </h1>

            <p className="mx-auto mt-5 max-w-87.5 text-[13px] leading-7 text-[#6f6f69]">
              {successMessage}
            </p>

            <p className="mx-auto mt-4 max-w-87.5 text-[12px] leading-6 text-[#85857e]">
              Please check your email and follow the verification link to
              activate your account.
            </p>

            <Link
              href="/"
              className="mt-9 inline-flex min-h-12 w-full max-w-[320px] items-center justify-center bg-[#171717] px-8 text-[11px] font-semibold uppercase tracking-[0.16em] text-white transition-colors duration-300 hover:bg-[#3a3a36]"
            >
              Return to Homepage
            </Link>
          </div>
        )}

        {/* Bottom Signature */}
        <div className="mx-auto mt-14 h-px w-12 bg-[#deded8]" />

        <p className="mt-5 text-center text-[10px] uppercase tracking-[0.18em] text-[#a0a099]">
          Style · Performance · You
        </p>
      </section>
    </main>
  );
}
