"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { useCustomerAuth } from "@/context/customer-auth-context";
import { FaOpencart } from "react-icons/fa6";
import { FiUser } from "react-icons/fi";
import { RiArrowRightLongFill } from "react-icons/ri";
import { TfiPackage } from "react-icons/tfi";

import { GrBookmark } from "react-icons/gr";
import { IoIosLogOut } from "react-icons/io";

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
          <div className="mx-auto h-7 w-7 animate-spin rounded-full border-2 border-[#e5e5e0] border-t-[#171717]" />
          <p className="mt-4 text-[10px] uppercase tracking-[0.16em] text-[#85857e]">
            Loading account
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 bg-white px-5 py-16 sm:px-8 sm:py-24">
      <div className="mx-auto w-full max-w-225">
        <div className="mb-5 pb-5">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#71716c]">
            My SEPY
          </p>

          <h1 className="text-[30px] font-semibold tracking-[-0.04em] text-[#171717] sm:text-[36px]">
            Hello, {customer.name}
          </h1>

          <p className="mt-3 text-[12px] text-[#85857e] font-medium">
            Manage your account and shopping activity.
          </p>
        </div>

        <section className="mb-12">
          <div className="mb-5 flex items-center gap-3">
            <FiUser size={20} strokeWidth={2.5} className="text-[#171717]" />
            <h2 className="text-[15px] font-bold text-[#171717]">
              Personal information
            </h2>
          </div>

          <div className="grid gap-6 border-y border-dotted border-[#e5e5e0] py-6 sm:grid-cols-2">
            <div>
              <p className="text-[10px] uppercase tracking-[0.12em] text-[#85857e] font-semibold">
                Full name
              </p>
              <p className="mt-2 wrap-break-word text-[13px] text-[#171717] font-semibold">
                {customer.name}
              </p>
            </div>

            <div>
              <p className="text-[10px] uppercase tracking-[0.12em] text-[#85857e] font-semibold">
                Email address
              </p>
              <p className="mt-2 break-all text-[13px] text-[#171717] font-semibold">
                {customer.email}
              </p>
            </div>
          </div>
        </section>

        <section>
          <div className="mb-5 flex items-center gap-3">
            <FaOpencart
              size={20}
              strokeWidth={2.5}
              className="text-[#171717]"
            />
            <h2 className="text-[15px] font-bold text-[#171717]">
              Your Shopping
            </h2>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Link
              href="/orders"
              className="group flex min-h-22 items-center justify-between border border-border px-5 py-5 transition-colors hover:border-border-strong"
            >
              <div className="flex items-center gap-4">
                <TfiPackage
                  size={20}
                  strokeWidth={1}
                  className="text-[#85857e]"
                />
                <div>
                  <p className="text-[12px] font-semibold text-[#171717]">
                    My Orders
                  </p>
                  <p className="mt-1 text-[11px] text-[#85857e] font-medium">
                    View order history
                  </p>
                </div>
              </div>

              <RiArrowRightLongFill
                size={20}
                className="text-[#85857e] transition-transform duration-300 group-hover:translate-x-1 group-hover:text-[#555454]"
              />
            </Link>

            <Link
              href="/wishlist"
              className="group flex min-h-22 items-center justify-between border border-border px-5 py-5 transition-colors hover:border-border-strong"
            >
              <div className="flex items-center gap-4">
                <GrBookmark
                  size={20}
                  strokeWidth={1}
                  className="text-[#85857e]"
                />
                <div>
                  <p className="text-[12px] font-semibold text-[#171717]">
                    My Wishlist
                  </p>
                  <p className="mt-1 text-[11px] text-[#85857e] font-medium">
                    View saved items
                  </p>
                </div>
              </div>

              <RiArrowRightLongFill
                size={20}
                className="text-[#85857e] transition-transform duration-300 group-hover:translate-x-1 group-hover:text-[#555454]"
              />
            </Link>
          </div>
        </section>

        <div className="mt-12 border-t border-[#e5e5e0] pt-7">
          {logoutError && (
            <p role="alert" className="mb-4 text-[12px] text-[#a52a2a]">
              {logoutError}
            </p>
          )}

          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoggingOut}
            className="inline-flex h-11 items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#656560] transition-colors hover:text-[#171717] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <IoIosLogOut size={20} strokeWidth={1} />
            {isLoggingOut ? "Signing out..." : "Sign out"}
          </button>
        </div>
      </div>
    </main>
  );
}
