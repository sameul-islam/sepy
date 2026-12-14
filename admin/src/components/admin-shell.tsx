"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { IoMenuSharp } from "react-icons/io5";
import {
  LuLayoutDashboard,
  LuPackage,
  LuPanelsTopLeft,
  LuLayers2,
  LuShoppingBag,
  LuLogOut,
  LuLock,
  LuHouse,
  LuActivity,
} from "react-icons/lu";
import { MdArrowRight } from "react-icons/md";
import { RiCloseLargeLine } from "react-icons/ri";

const activeNavigation = [
  {
    label: "Overview",
    href: "/",
    icon: LuLayoutDashboard,
  },
  {
    label: "Products",
    href: "/products",
    icon: LuPackage,
  },
  {
    label: "Categories",
    href: "/categories",
    icon: LuPanelsTopLeft,
  },
  {
    label: "Homepage Categories",
    href: "/homepage-categories",
    icon: LuHouse,
  },
  {
    label: "Activities",
    href: "/activities",
    icon: LuActivity,
  },
  {
    label: "Homepage Activities",
    href: "/homepage-activities",
    icon: LuHouse,
  },
];

const upcomingNavigation = [
  {
    label: "Variants",
    icon: LuLayers2,
  },
  {
    label: "Orders",
    icon: LuShoppingBag,
  },
];

type AdminShellProps = {
  children: ReactNode;
};

type NavigationContentProps = {
  pathname: string;
  closeMobileMenu: () => void;
  logoutError: string;
  handleLogout: () => Promise<void>;
  isLoggingOut: boolean;
};

function NavigationContent({
  pathname,
  closeMobileMenu,
  logoutError,
  handleLogout,
  isLoggingOut,
}: NavigationContentProps) {
  return (
    <>
      <div className="flex h-15 items-center justify-between lg:justify-center border-b border-dashed border-border px-2">
        <Link
          href="/"
          onClick={closeMobileMenu}
          aria-label="SEPY Admin home"
          className="flex items-center"
        >
          <Image
            src="/images/brand/sepy-symbol.png"
            alt="SEPY"
            width={90}
            height={90}
            priority
            className="object-contain"
          />
        </Link>

        <button
          type="button"
          onClick={closeMobileMenu}
          aria-label="Close navigation"
          className="flex size-9 items-center justify-center text-[#3c3c3b] hover:text-[#151515] lg:hidden cursor-pointer"
        >
          <RiCloseLargeLine size={22} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-5">
        <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-widest text-[#898988]">
          Workspace
        </p>

        <nav aria-label="Main navigation" className="space-y-1">
          {activeNavigation.map((item) => {
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);

            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={closeMobileMenu}
                aria-current={isActive ? "page" : undefined}
                className={`flex h-11 items-center gap-3 px-3 text-[13px] font-bold transition-colors rounded-md ${
                  isActive
                    ? "bg-[#2f2f2f] text-white"
                    : "text-[#555550] hover:bg-[#f4f4f1] hover:text-[#171717]"
                }`}
              >
                <Icon size={18} strokeWidth={1.8} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="mb-3 mt-9 flex items-center justify-between px-3">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#92928b]">
            Coming soon
          </p>
        </div>

        <div className="space-y-1">
          {upcomingNavigation.map((item) => {
            const Icon = item.icon;

            return (
              <div
                key={item.label}
                aria-disabled="true"
                className="flex h-11 cursor-not-allowed items-center justify-between px-3 text-[13px] font-medium text-[#aaa9a2]"
              >
                <span className="flex items-center gap-3">
                  <Icon size={18} strokeWidth={1.8} />
                  {item.label}
                </span>

                <LuLock size={13} />
              </div>
            );
          })}
        </div>
      </div>

      <div className="border-t border-border p-4">
        {logoutError && (
          <p role="alert" className="mb-3 text-xs font-medium text-red-600">
            {logoutError}
          </p>
        )}

        <button
          type="button"
          onClick={handleLogout}
          disabled={isLoggingOut}
          className="flex h-11 w-full items-center gap-3 px-3 text-[13px] font-semibold text-[#555550] transition-colors hover:bg-[#f5f5f2] hover:text-[#171717] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
        >
          <LuLogOut size={18} />
          {isLoggingOut ? "Signing out..." : "Sign out"}
        </button>

        <div className="mt-3 border-t border-[#e5e5e0] pt-4">
          <p className="text-[10px] font-semibold text-[#92928b]">SEPY ADMIN</p>
          <p className="mt-1 text-[11px] font-medium text-[#6b6b65]">
            Fashion & Fitness Commerce
          </p>
        </div>
      </div>
    </>
  );
}

export default function AdminShell({ children }: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  const currentPage =
    activeNavigation.find((item) =>
      item.href === "/"
        ? pathname === "/"
        : pathname === item.href || pathname.startsWith(`${item.href}/`),
    )?.label ?? "Administration";

  async function handleLogout() {
    if (isLoggingOut) return;

    setIsLoggingOut(true);
    setLogoutError("");

    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
      });

      const result: unknown = await response.json();

      if (
        !response.ok ||
        typeof result !== "object" ||
        result === null ||
        !("success" in result) ||
        result.success !== true
      ) {
        throw new Error(
          typeof result === "object" &&
            result !== null &&
            "message" in result &&
            typeof result.message === "string"
            ? result.message
            : "Unable to log out. Please try again.",
        );
      }

      router.replace("/login");
      router.refresh();
    } catch (error) {
      setLogoutError(
        error instanceof Error
          ? error.message
          : "Unable to log out. Please try again.",
      );
      setIsLoggingOut(false);
    }
  }

  function closeMobileMenu() {
    setMobileMenuOpen(false);
  }

  return (
    <div className="min-h-screen bg-[#fafaf9] text-[#171717]">
      <div className="flex min-h-screen">
        {/* Desktop sidebar */}
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-63 flex-col border-r border-border bg-white lg:flex">
          <NavigationContent
            pathname={pathname}
            closeMobileMenu={closeMobileMenu}
            logoutError={logoutError}
            handleLogout={handleLogout}
            isLoggingOut={isLoggingOut}
          />
        </aside>

        {/* Mobile drawer overlay */}
        {mobileMenuOpen && (
          <button
            type="button"
            aria-label="Close navigation overlay"
            onClick={closeMobileMenu}
            className="fixed inset-0 z-40 bg-black/35 transition-colors duration-500 lg:hidden"
          />
        )}

        {/* Mobile drawer */}
        <aside
          aria-label="Mobile navigation drawer"
          aria-hidden={!mobileMenuOpen}
          className={`fixed inset-y-0 left-0 z-50 flex w-[min(82vw,300px)] flex-col border-r border-[#e5e5e0] bg-white transition-transform duration-500 rounded-r-md lg:hidden ${
            mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <NavigationContent
            pathname={pathname}
            closeMobileMenu={closeMobileMenu}
            logoutError={logoutError}
            handleLogout={handleLogout}
            isLoggingOut={isLoggingOut}
          />
        </aside>

        {/* Main workspace */}
        <div className="flex min-h-screen min-w-0 flex-1 flex-col lg:ml-63">
          <header className="sticky top-0 z-20 flex h-15 shrink-0 items-center justify-between border-b border-border bg-white/95 px-4 backdrop-blur sm:px-7 lg:px-9">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation"
                aria-expanded={mobileMenuOpen}
                className="flex shrink-0 items-center justify-center lg:hidden"
              >
                <IoMenuSharp size={26} />
              </button>

              <div className="min-w-0 flex items-center gap-1 text-sm text-[#565655] font-semibold">
                <span className="hidden lg:block">sepy</span>
                <MdArrowRight className="hidden lg:block" size={22} />
                <p className="cursor-pointer hover:text-[#151515]">
                  {currentPage}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center">
              <div
                aria-label="Administrator"
                className="flex items-center justify-center h-9 w-9 border-2 border-gray-500 rounded-full overflow-hidden"
              >
                <Image
                  src="/images/brand/admin.webp"
                  alt="SEPY"
                  width={38}
                  height={38}
                  priority
                  className="object-cover "
                />
              </div>
            </div>
          </header>

          <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-7 sm:px-7 sm:py-9 lg:px-9 lg:py-10">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
