
"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

type LoginResponse = {
  success: boolean;
  message?: string;
  data?: {
    admin?: {
      id: string;
      email: string;
      role: string;
    };
  };
};

export default function AdminLoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isLoading) return;

    setError("");
    setIsLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "same-origin",
        cache: "no-store",
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password,
        }),
      });

      const result = (await response.json()) as LoginResponse;

      if (
        !response.ok ||
        !result.success ||
        result.data?.admin?.role !== "admin"
      ) {
        setError(result.message || "Unable to sign in. Please try again.");
        return;
      }

      router.replace("/");
      router.refresh();
    } catch {
      setError("Unable to connect to the server. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen flex-col bg-white">
      {/* Brand header */}
      <header className="flex h-20 items-center border-b border-[#e5e5e0] px-6 sm:px-10">
        <Link href="/" className="flex items-baseline gap-2">
          <span className="text-2xl font-bold uppercase tracking-tight">
            sepy
          </span>
          <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#85857e]">
            Admin
          </span>
        </Link>
      </header>

      {/* Login section */}
      <section className="flex flex-1 items-center justify-center px-5 py-16">
        <div className="w-full max-w-md">
          <div className="mb-10">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#85857e]">
              SEPY — Administration
            </p>

            <h1 className="mt-4 text-4xl font-semibold tracking-[-0.04em] sm:text-5xl">
              Welcome back.
            </h1>

            <p className="mt-4 text-sm font-medium leading-7 text-[#5f5f5a]">
              Sign in to access your administration workspace.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Email */}
            <div>
              <label
                htmlFor="email"
                className="mb-2 block text-xs font-bold"
              >
                Email address
              </label>

              <input
                id="email"
                name="email"
                type="email"
                autoComplete="username"
                required
                maxLength={254}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="admin@example.com"
                disabled={isLoading}
                className="h-12 w-full border border-[#e5e5e0] bg-white px-4 text-sm font-medium outline-none transition-colors placeholder:text-[#a1a19a] hover:border-[#cfcfc8] focus:border-[#171717] disabled:cursor-not-allowed disabled:bg-[#f7f7f5]"
              />
            </div>

            {/* Password */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <label
                  htmlFor="password"
                  className="block text-xs font-bold"
                >
                  Password
                </label>
              </div>

              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  maxLength={128}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  disabled={isLoading}
                  className="h-12 w-full border border-[#e5e5e0] bg-white px-4 pr-20 text-sm font-medium outline-none transition-colors placeholder:text-[#a1a19a] hover:border-[#cfcfc8] focus:border-[#171717] disabled:cursor-not-allowed disabled:bg-[#f7f7f5]"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword((previous) => !previous)}
                  disabled={isLoading}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-4 text-[10px] font-bold uppercase tracking-wider text-[#5f5f5a] hover:text-[#171717]"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            {/* Error message */}
            {error && (
              <div
                role="alert"
                aria-live="polite"
                className="border border-[#e5c5c5] bg-[#fff8f8] px-4 py-3 text-xs font-semibold leading-6 text-[#a52a2a]"
              >
                {error}
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={isLoading || !email.trim() || !password}
              className="flex h-12 w-full items-center justify-center bg-[#171717] px-5 text-xs font-bold uppercase tracking-[0.14em] text-white transition-colors hover:bg-[#383838] disabled:cursor-not-allowed disabled:bg-[#85857e]"
            >
              {isLoading ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <p className="mt-10 border-t border-[#e5e5e0] pt-6 text-center text-[10px] font-semibold uppercase tracking-[0.12em] text-[#85857e]">
            SEPY — Style engendered performance & you
          </p>
        </div>
      </section>
    </main>
  );
}
