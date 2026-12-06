"use client";

import Image from "next/image";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { LuArrowRight, LuEye, LuEyeOff } from "react-icons/lu";
import { LiaArrowRightSolid, LiaLongArrowAltRightSolid } from "react-icons/lia";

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
    <main className="flex min-h-screen items-center justify-center bg-[#FBFBFB] px-3 py-8 sm:px-8">
      <section className="w-full bg-[#EFEFEE] p-5 md:p-8 max-w-xl rounded-2xl shadow-lg  border border-border-strong">
        {/* Brand */}
        <div className="mb-8 flex flex-col items-center">
          <Image
            src="/images/brand/sepy-symbol.png"
            alt="SEPY"
            width={240}
            height={60}
            priority
            className="h-auto w-25 object-contain"
          />

          <div className="mt-2 h-px w-14 bg-[#898988]" />

          <p className="mt-3 text-[10px] font-bold uppercase tracking-widest text-[#565655]">
            Administration
          </p>
        </div>

        {/* Heading */}
        <div className="mb-8 text-center">
          <h1 className="font-display text-[45px] font-extrabold leading-tight tracking-[-0.035em] text-[#171717] sm:text-[50px]">
            Welcome back
          </h1>

          <p className="mt-2 text-[13px] font-semibold leading-6 text-[#898988]">
            Sign in to manage your SEPY store.
          </p>
        </div>

        {/* Login form */}
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Email */}
          <div>
            <label
              htmlFor="email"
              className="mb-1.5 block text-xs font-bold text-[#2B2B2A]"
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
              className="h-12 w-full border border-[#e5e5e0] bg-white px-4 text-[13px] font-semibold text-[#171717] outline-none transition-colors placeholder:text-[#a1a19a] hover:border-[#cfcfc8] focus:border-[#171717] disabled:cursor-not-allowed disabled:bg-[#f7f7f5]"
            />
          </div>

          {/* Password */}
          <div>
            <label
              htmlFor="password"
              className="mb-1.5 block text-xs font-bold text-[#2B2B2A]"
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
                maxLength={128}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter your password"
                disabled={isLoading}
                className="h-12 w-full border border-[#e5e5e0] bg-white px-4 pr-12 text-[13px] font-semibold text-[#171717] outline-none transition-colors placeholder:text-[#a1a19a] hover:border-[#cfcfc8] focus:border-[#171717] disabled:cursor-not-allowed disabled:bg-[#f7f7f5]"
              />

              <button
                type="button"
                onClick={() => setShowPassword((previous) => !previous)}
                disabled={isLoading}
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
              className="border border-[#e5c5c0] bg-[#fff9f8] px-3 py-2.5 text-xs leading-5 font-bold text-[#a52a2a]"
            >
              {error}
            </div>
          )}

          {/* Submit */}
          <button
            type="submit"
            disabled={isLoading || !email.trim() || !password}
            className="group flex h-12 w-full items-center justify-between bg-[#171717] px-5 font-bold text-white transition-colors hover:bg-[#353535] disabled:cursor-not-allowed disabled:bg-[#85857e] cursor-pointer"
          >
            <span className="text-xs font-bold uppercase tracking-widest">
              {isLoading ? "Signing in..." : "Sign in"}
            </span>

            {isLoading ? (
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
            ) : (
              <LiaArrowRightSolid
                size={17}
                strokeWidth={1.7}
                className="transition-transform group-hover:translate-x-1"
              />
            )}
          </button>
        </form>

        {/* Footer */}
        <div className="mt-8 border-t border-border-strong pt-5 text-center">
          <p className="text-[9px] font-semibold uppercase tracking-[0.15em] text-[#898988]">
            SEPY <span className="mx-2">·</span> Admin Workspace
          </p>
        </div>
      </section>
    </main>
  );
}
