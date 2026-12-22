"use client";

import {
  useEffect,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LuEye, LuEyeOff } from "react-icons/lu";

import { useCustomerAuth } from "@/context/customer-auth-context";
import { startCustomerGoogleAuth } from "@/lib/customer-auth";

const subscribeToLocation = () => () => {};

const getGoogleAuthError = () =>
  new URLSearchParams(window.location.search).get("googleAuth") === "failed";

const getServerGoogleAuthError = () => false;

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

export default function LoginPage() {
  const router = useRouter();
  const { login, status } = useCustomerAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const googleAuthFailed = useSyncExternalStore(
    subscribeToLocation,
    getGoogleAuthError,
    getServerGoogleAuthError,
  );

  useEffect(() => {
    if (status === "authenticated") {
      router.replace("/account");
    }
  }, [status, router]);

  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);

    if (searchParams.has("googleAuth")) {
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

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
      await login({ email: normalizedEmail, password });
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

  const isDisabled =
    isLoading || status === "loading" || status === "authenticated";

  return (
    <main className="flex flex-1 items-center justify-center bg-white px-5 py-24 sm:px-8 sm:py-28">
      <section className="w-full max-w-100">
        <div className="mb-10 text-center">
          <h1 className="text-2xl md:text-3xl font-bold tracking-[-0.04em] text-[#171717]">
            Sign in
          </h1>
        </div>

        <form onSubmit={handleSubmit} className="sepy-auth-form space-y-7">
          <div>
            <input
              id="login-email"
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
              disabled={isDisabled}
              className="h-10 w-full border-0 border-b border-[#dcdcd6] bg-transparent px-2 text-xs text-[#171717] font-semibold outline-none transition-colors placeholder:text-[#b0b0aa] hover:border-[#a5a59e] focus:border-[#171717] disabled:opacity-50"
            />
          </div>

          <div>
            <div className="relative">
              <input
                id="login-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter your password"
                disabled={isDisabled}
                className="h-10 w-full border-0 border-b border-[#dcdcd6] bg-transparent px-2 pr-10 text-xs text-[#171717] font-semibold outline-none transition-colors placeholder:text-[#b0b0aa] hover:border-[#a5a59e] focus:border-[#171717] disabled:opacity-50"
              />
              <button
                type="button"
                onClick={() => setShowPassword((previous) => !previous)}
                disabled={isDisabled}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                className="absolute inset-y-0 right-0 flex w-9 items-center justify-center text-[#85857e] hover:text-[#171717]"
              >
                {showPassword ? <LuEyeOff size={17} /> : <LuEye size={17} />}
              </button>
            </div>
          </div>

          <div className="flex justify-end -mt-5">
            <Link
              href="/forgot-password"
              className="text-[11px] font-semibold text-[#777770] underline underline-offset-4 transition-colors hover:text-[#171717]"
            >
              Forgot password?
            </Link>
          </div>

          {(error || googleAuthFailed) && (
            <div
              role="alert"
              aria-live="polite"
              className="border border-[#e5c5c0] bg-[#fff9f8] px-4 py-2 text-xs font-semibold leading-5 text-[#a52a2a]"
            >
              {error ||
                "Google sign-in could not be completed. Please try again or use your email and password."}
            </div>
          )}

          <button
            type="submit"
            disabled={isDisabled || !email.trim() || !password}
            className="flex h-10 w-full items-center justify-center bg-[#171717] px-5 text-[11px] font-semibold uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#353535] disabled:cursor-not-allowed"
          >
            {status === "loading"
              ? "Checking session..."
              : isLoading
                ? "Signing in..."
                : "Sign in"}
          </button>
        </form>

        <div className="my-7 flex items-center gap-4">
          <div className="h-px flex-1 bg-[#e8e8e4]" />
          <span className="text-[10px] text-[#999991] font-semibold">OR</span>
          <div className="h-px flex-1 bg-[#e8e8e4]" />
        </div>

        <button
          type="button"
          onClick={startCustomerGoogleAuth}
          aria-label="Continue with Google"
          className="flex h-11 w-full cursor-pointer items-center justify-center gap-3 border border-[#e5e5e0] bg-white text-[12px] font-semibold text-[#777770]"
        >
          <GoogleIcon />
          <span>Continue with Google</span>
        </button>

        <div className="mt-9 text-center">
          <p className="text-[12px] text-[#85857e] font-semibold">
            New to SEPY?{" "}
            <Link
              href="/register"
              className="font-semibold text-[#171717] underline underline-offset-4 hover:text-[#666660]"
            >
              Create an account
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
