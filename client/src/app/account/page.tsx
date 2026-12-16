"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LuArrowRight, LuLogOut, LuPackage, LuUserRound } from "react-icons/lu";

import { useCustomerAuth } from "@/context/customer-auth-context";

export default function AccountPage() {
  const router = useRouter();

  const { customer, status, logout } = useCustomerAuth();

  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login");
    }
  }, [status, router]);

  async function handleLogout() {
    if (isLoggingOut) return;

    setIsLoggingOut(true);
    setLogoutError("");

    try {
      await logout();
      router.replace("/login");
      router.refresh();
    } catch {
      setLogoutError(
        "We could not complete the sign-out request. Please try again.",
      );
    } finally {
      setIsLoggingOut(false);
    }
  }

  if (status !== "authenticated" || !customer) {
    return (
      <main className="flex min-h-[65vh] flex-1 items-center justify-center bg-white px-5">
        <div className="text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[#e5e5e0] border-t-[#171717]" />

          <p className="mt-5 text-[11px] uppercase tracking-[0.18em] text-[#85857e]">
            Loading your account
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 bg-white px-5 pb-20 pt-32 sm:px-8 sm:pt-36 lg:pb-28 lg:pt-40">
      <div className="mx-auto w-full max-w-5xl">
        {/* Page Heading */}
        <div className="mb-12 border-b border-[#e5e5e0] pb-9">
          <p className="mb-4 text-[10px] font-semibold uppercase tracking-[0.25em] text-[#85857e]">
            SEPY CUSTOMER ACCOUNT
          </p>

          <h1 className="font-display text-5xl font-medium tracking-[-0.035em] text-[#171717] sm:text-6xl">
            My Account
          </h1>

          <p className="mt-4 max-w-lg text-[13px] leading-7 text-[#85857e]">
            Welcome to your personal SEPY space. Manage your account and stay
            connected with your experience.
          </p>
        </div>

        {/* Customer Profile */}
        <section className="border border-[#e5e5e0]">
          <div className="flex items-center gap-4 border-b border-[#e5e5e0] px-6 py-6 sm:px-8">
            <div className="flex h-11 w-11 items-center justify-center bg-[#f7f7f5] text-[#171717]">
              <LuUserRound size={19} strokeWidth={1.5} />
            </div>

            <div>
              <h2 className="text-[13px] font-semibold text-[#171717]">
                Personal Information
              </h2>

              <p className="mt-1 text-[11px] text-[#85857e]">
                Your customer account details
              </p>
            </div>
          </div>

          <div className="grid gap-7 px-6 py-7 sm:grid-cols-2 sm:px-8">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[#85857e]">
                Full Name
              </p>

              <p className="mt-2 wrap-break-word text-[14px] text-[#171717]">
                {customer.name}
              </p>
            </div>

            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[#85857e]">
                Email Address
              </p>

              <p className="mt-2 break-all text-[14px] text-[#171717]">
                {customer.email}
              </p>
            </div>
          </div>
        </section>

        {/* Account Shortcuts */}
        <section className="mt-10">
          <h2 className="mb-5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#85857e]">
            Your Activities
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <Link
              href="/orders"
              className="group flex items-center justify-between border border-[#e5e5e0] p-6 transition-colors hover:border-[#171717]"
            >
              <div className="flex items-center gap-4">
                <LuPackage
                  size={20}
                  strokeWidth={1.5}
                  className="text-[#85857e]"
                />

                <div>
                  <h3 className="text-[13px] font-semibold text-[#171717]">
                    My Orders
                  </h3>

                  <p className="mt-1 text-[11px] text-[#85857e]">
                    View your order history
                  </p>
                </div>
              </div>

              <LuArrowRight
                size={17}
                className="text-[#85857e] transition-transform group-hover:translate-x-1 group-hover:text-[#171717]"
              />
            </Link>

            <Link
              href="/wishlist"
              className="group flex items-center justify-between border border-[#e5e5e0] p-6 transition-colors hover:border-[#171717]"
            >
              <div className="flex items-center gap-4">
                <LuUserRound
                  size={20}
                  strokeWidth={1.5}
                  className="text-[#85857e]"
                />

                <div>
                  <h3 className="text-[13px] font-semibold text-[#171717]">
                    My Wishlist
                  </h3>

                  <p className="mt-1 text-[11px] text-[#85857e]">
                    Explore your saved items
                  </p>
                </div>
              </div>

              <LuArrowRight
                size={17}
                className="text-[#85857e] transition-transform group-hover:translate-x-1 group-hover:text-[#171717]"
              />
            </Link>
          </div>
        </section>

        {/* Logout */}
        <section className="mt-12 border-t border-[#e5e5e0] pt-8">
          {logoutError && (
            <p role="alert" className="mb-4 text-[12px] text-[#a52a2a]">
              {logoutError}
            </p>
          )}

          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoggingOut}
            className="inline-flex h-12 items-center gap-3 border border-[#e5e5e0] px-6 text-[11px] font-semibold uppercase tracking-[0.15em] text-[#171717] transition-colors hover:border-[#171717] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <LuLogOut size={16} strokeWidth={1.5} />

            {isLoggingOut ? "Signing out..." : "Sign out"}
          </button>
        </section>
      </div>
    </main>
  );
}
