"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LuEye, LuEyeOff, LuArrowRight } from "react-icons/lu";

import { useCustomerAuth } from "@/context/customer-auth-context";

export default function LoginPage() {
  const router = useRouter();

  const { login, status } = useCustomerAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const [error, setError] = useState("");

  // Redirect customers who are already authenticated.
  useEffect(() => {
    if (status === "authenticated") {
      router.replace("/account");
    }
  }, [status, router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isLoading || status === "loading") return;

    setError("");

    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail || !password) {
      setError("Please enter your email address and password.");
      return;
    }

    setIsLoading(true);

    try {
      await login({
        email: normalizedEmail,
        password,
      });

      router.replace("/account");
      router.refresh();
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Unable to sign in. Please try again.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <main className="flex flex-1 items-center justify-center bg-white px-5 pb-20 pt-32 sm:px-8 sm:pt-36 lg:pb-28 lg:pt-40">
      <section className="w-full max-w-115">

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="space-y-6">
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
              disabled={isLoading || status === "loading"}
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
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter your password"
                disabled={isLoading || status === "loading"}
                className="h-13 w-full border border-[#e5e5e0] bg-white px-4 pr-12 text-[13px] text-[#171717] outline-none transition-colors placeholder:text-[#a1a19a] hover:border-[#cfcfc8] focus:border-[#171717] disabled:cursor-not-allowed disabled:bg-[#f7f7f5]"
              />

              <button
                type="button"
                onClick={() => setShowPassword((previous) => !previous)}
                disabled={isLoading || status === "loading"}
                aria-label={showPassword ? "Hide password" : "Show password"}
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
              isLoading ||
              status === "loading" ||
              status === "authenticated" ||
              !email.trim() ||
              !password
            }
            className="group flex h-13 w-full items-center justify-between bg-[#171717] px-5 text-white transition-colors duration-300 hover:bg-[#353535] disabled:cursor-not-allowed disabled:bg-[#85857e]"
          >
            <span className="text-[11px] font-semibold uppercase tracking-[0.17em]">
              {status === "loading"
                ? "Checking your session..."
                : isLoading
                  ? "Signing in..."
                  : "Sign in"}
            </span>

            {isLoading || status === "loading" ? (
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
            ) : (
              <LuArrowRight
                size={18}
                strokeWidth={1.5}
                className="transition-transform duration-300 group-hover:translate-x-1"
              />
            )}
          </button>
        </form>

        {/* Registration Link */}
        <div className="mt-9 border-t border-[#e5e5e0] pt-7 text-center">
          <p className="text-[13px] text-[#85857e]">
            Don&apos;t have an account?{" "}
            <Link
              href="/register"
              className="font-semibold text-[#171717] underline decoration-[#cfcfc8] underline-offset-4 transition-colors hover:decoration-[#171717]"
            >
              Create an account
            </Link>
          </p>
        </div>

        {/* Bottom Signature */}
        <div className="mx-auto mt-14 h-px w-12 bg-[#deded8]" />

        <p className="mt-5 text-center text-[10px] uppercase tracking-[0.18em] text-[#a0a099]">
          Style · Performance · You
        </p>
      </section>
    </main>
  );
}
