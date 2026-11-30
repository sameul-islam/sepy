import Link from "next/link";
import AdminShell from "@/components/admin-shell";
import { LiaArrowRightSolid } from "react-icons/lia";

export default function AdminHome() {
  return (
    <AdminShell>
      <div className="max-w-3xl">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#85857e]">
          Workspace overview
        </p>

        <h2 className="mt-3 text-2xl font-bold leading-[1.05] tracking-[-0.04em] sm:text-4xl">
          Welcome to — SEPY.
        </h2>

        <p className="mt-4 max-w-xl text-sm font-semibold leading-7 text-[#5f5f5a]">
          Manage your products, categories and product variants from one simple
          workspace.
        </p>
      </div>

      <div className="mt-12 border-y border-[#e5e5e0]">
        <div className="grid gap-0 sm:grid-cols-2 lg:grid-cols-3">
          <QuickLink
            number="01"
            title="Products"
            description="Create and manage your product catalogue."
            href="/products"
          />

          <QuickLink
            number="02"
            title="Categories"
            description="Organize your collections and categories."
            href="/categories"
          />

          <QuickLink
            number="03"
            title="Variants"
            description="Manage sizes, colors, prices and stock."
            href="/variants"
          />
        </div>
      </div>

      <div className="mt-10 flex flex-col gap-3 border border-[#e5e5e0] bg-[#f7f7f5] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7">
        <div>
          <p className="text-sm font-bold">Your workspace is ready.</p>
          <p className="mt-2 text-xs font-semibold leading-6 text-[#5f5f5a]">
            Management features will appear here as they are connected.
          </p>
        </div>

        <span className="inline-flex w-fit items-center border border-[#cfcfc8] bg-white px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-[#5f5f5a]">
          Setup in progress
        </span>
      </div>
    </AdminShell>
  );
}

type QuickLinkProps = {
  number: string;
  title: string;
  description: string;
  href: string;
};

function QuickLink({ number, title, description, href }: QuickLinkProps) {
  return (
    <Link
      href={href}
      className="group border-b border-[#e5e5e0] px-5 py-5 sm:py-7 transition-colors hover:bg-[#f7f7f5] sm:px-6 last:border-b-0 lg:border-b-0 lg:border-r lg:last:border-r-0"
    >
      <span className="text-xs border border-border-strong p-2 rounded-full font-bold tracking-widest text-[#21211f]">
        {number}
      </span>

      <div className="mt-5 flex items-center justify-between">
        <h3 className="text-base font-bold tracking-tight">{title}</h3>
        <span
          aria-hidden="true"
          className="text-lg text-[#85857e] transition-transform duration-300 group-hover:translate-x-1 group-hover:text-[#171717]"
        >
          <LiaArrowRightSolid />
        </span>
      </div>

      <p className="mt-2 max-w-xs text-xs font-semibold leading-6 text-[#5f5f5a]">
        {description}
      </p>
    </Link>
  );
}
