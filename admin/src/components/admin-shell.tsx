"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import {
  LuLayoutDashboard,
  LuPackage,
  LuPanelsTopLeft,
  LuLayers2,
  LuShoppingBag,
} from "react-icons/lu";

const navigation = [
  { label: "Overview", href: "/", icon: <LuLayoutDashboard /> },
  { label: "Products", href: "/products", icon: <LuPackage /> },
  { label: "Categories", href: "/categories", icon: <LuPanelsTopLeft /> },
  { label: "Variants", href: "/variants", icon: <LuLayers2 /> },
  { label: "Orders", href: "/orders", icon: <LuShoppingBag /> },
];

type AdminShellProps = {
  children: ReactNode;
};

export default function AdminShell({ children }: AdminShellProps) {
  const pathname = usePathname();

  const currentPage = navigation.find((item) =>
    item.href === "/"
      ? pathname === "/"
      : pathname === item.href || pathname.startsWith(`${item.href}/`),
  );

  const pageTitle = currentPage?.label ?? "Administration";

  return (
    <div className="min-h-screen bg-white text-[#171717]">
      <div className="flex min-h-screen">
        {/* Desktop sidebar */}
        <aside className="hidden w-64 shrink-0 border-r border-[#e5e5e0] bg-white lg:flex lg:flex-col">
          <div className="flex h-18 items-center border-b border-[#e5e5e0] px-7">
            <Link href="/" className="flex items-baseline gap-2">
              <span className="text-2xl font-bold uppercase">sepy</span>
              <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#6c6c67]">
                Admin
              </span>
            </Link>
          </div>

          <div className="flex-1 px-4 py-8">
            <p className="mb-4 px-3 text-xs font-bold uppercase tracking-widest text-[#090909]">
              Workspace
            </p>

            <nav aria-label="Main navigation" className="space-y-1">
              {navigation.map((item) => {
                const isActive =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname === item.href ||
                      pathname.startsWith(`${item.href}/`);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    className={`flex h-11 items-center gap-3 px-3 text-[13px] font-bold transition-colors ${
                      isActive
                        ? "bg-[#f1f1ee] text-[#0f0e0e]"
                        : "text-[#454541] hover:bg-[#f7f7f5] hover:text-[#0a0a0a]"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="flex w-5 items-center justify-center text-base"
                    >
                      {item.icon}
                    </span>
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="border-t border-[#e5e5e0] px-7 py-5">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#51514e]">
              SEPY
            </p>
            <p className="mt-1 text-xs font-semibold text-[#2e2e2c]">
              Administration
            </p>
          </div>
        </aside>

        {/* Main area */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 flex h-15 sm:h-18 items-center justify-between border-b border-[#e5e5e0] bg-white px-5 sm:px-8 lg:px-10">
            <div>
              <p className="text-[10px] sm:text-xs font-bold uppercase tracking-widest text-[#454540]">
                SEPY — Workspace
              </p>
              <h1 className="mt-1 text-sm font-bold tracking-tight">
                {pageTitle}
              </h1>
            </div>

            <div className="flex items-center gap-3">
              <span className="hidden text-xs font-bold text-[#54544f] sm:inline">
                Admin workspace
              </span>
              <div
                aria-label="Admin profile placeholder"
                className="flex size-9 items-center justify-center border border-[#e5e5e0] bg-[#f7f7f5] text-xs font-bold"
              >
                A
              </div>
            </div>
          </header>

          {/* Mobile navigation */}
          <nav
            aria-label="Mobile navigation"
            className="admin-scrollbar max-w-3xl  mx-3 flex gap-2 overflow-x-auto border-b border-[#e5e5e0] py-3 lg:hidden"
          >
            {navigation.map((item) => {
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname === item.href ||
                    pathname.startsWith(`${item.href}/`);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`shrink-0 border rounded-2xl px-3 py-2 text-xs font-bold transition-colors ${
                    isActive
                      ? "border-[#171717] bg-[#171717] text-white"
                      : "border-[#e5e5e0] text-[#444441] hover:border-[#cfcfc8]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <main className="mx-auto w-full max-w-360 flex-1 px-5 py-10 sm:px-8 sm:py-12 lg:px-10 lg:py-14">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
