import Link from "next/link";

const navigation = [
  {
    label: "Overview",
    href: "/",
    icon: "◫",
    active: true,
  },
  {
    label: "Products",
    href: "/products",
    icon: "□",
  },
  {
    label: "Categories",
    href: "/categories",
    icon: "◇",
  },
  {
    label: "Variants",
    href: "/variants",
    icon: "▦",
  },
  {
    label: "Orders",
    href: "/orders",
    icon: "↗",
  },
];

export default function AdminHome() {
  return (
    <div className="min-h-screen bg-white text-[#171717]">
      <div className="flex min-h-screen">
        {/* Sidebar */}
        <aside className="hidden w-64 shrink-0 border-r border-[#e5e5e0] bg-white lg:flex lg:flex-col">
          <div className="flex h-18 items-center border-b border-[#e5e5e0] px-7">
            <Link href="/" className="flex items-baseline gap-2">
              <span className="font-display text-3xl font-semibold tracking-[-0.04em]">
                SEPY
              </span>
              <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#85857e]">
                Admin
              </span>
            </Link>
          </div>

          <div className="flex-1 px-4 py-8">
            <p className="mb-4 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[#85857e]">
              Workspace
            </p>

            <nav aria-label="Main navigation" className="space-y-1">
              {navigation.map((item) => (
                <Link
                  key={item.label}
                  href={item.href}
                  aria-current={item.active ? "page" : undefined}
                  className={`flex h-11 items-center gap-3 px-3 text-[13px] font-semibold transition-colors ${
                    item.active
                      ? "bg-[#f1f1ee] text-[#171717]"
                      : "text-[#5f5f5a] hover:bg-[#f7f7f5] hover:text-[#171717]"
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
              ))}
            </nav>
          </div>

          <div className="border-t border-[#e5e5e0] px-7 py-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#85857e]">
              SEPY
            </p>
            <p className="mt-1 text-xs text-[#5f5f5a]">Administration</p>
          </div>
        </aside>

        {/* Main area */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Topbar */}
          <header className="sticky top-0 z-20 flex h-18 items-center justify-between border-b border-[#e5e5e0] bg-white px-5 sm:px-8 lg:px-10">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#85857e]">
                SEPY / Workspace
              </p>
              <h1 className="mt-1 text-sm font-bold tracking-tight">
                Administration
              </h1>
            </div>

            <div className="flex items-center gap-3">
              <span className="hidden text-xs font-medium text-[#5f5f5a] sm:inline">
                Admin workspace
              </span>
              <div className="flex size-9 items-center justify-center border border-[#e5e5e0] bg-[#f7f7f5] text-xs font-bold">
                A
              </div>
            </div>
          </header>

          {/* Mobile navigation */}
          <nav
            aria-label="Mobile navigation"
            className="admin-scrollbar flex gap-2 overflow-x-auto border-b border-[#e5e5e0] px-5 py-3 lg:hidden"
          >
            {navigation.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                aria-current={item.active ? "page" : undefined}
                className={`shrink-0 border px-3 py-2 text-xs font-semibold ${
                  item.active
                    ? "border-[#171717] bg-[#171717] text-white"
                    : "border-[#e5e5e0] text-[#5f5f5a]"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          {/* Dashboard content */}
          <main className="mx-auto w-full max-w-360 flex-1 px-5 py-10 sm:px-8 sm:py-12 lg:px-10 lg:py-14">
            <div className="max-w-3xl">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#85857e]">
                Workspace overview
              </p>

              <h2 className="mt-4 font-display text-5xl font-medium leading-[1.05] tracking-[-0.04em] sm:text-6xl">
                Welcome to SEPY.
              </h2>

              <p className="mt-5 max-w-xl text-sm leading-7 text-[#5f5f5a]">
                Manage your products, categories and product variants from one
                simple workspace.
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

            <div className="mt-12 flex flex-col gap-3 border border-[#e5e5e0] bg-[#f7f7f5] p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
              <div>
                <p className="text-sm font-bold">Your workspace is ready.</p>
                <p className="mt-2 text-xs leading-6 text-[#5f5f5a]">
                  Management features will appear here as they are connected.
                </p>
              </div>

              <span className="inline-flex w-fit items-center border border-[#cfcfc8] bg-white px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-[#5f5f5a]">
                Setup in progress
              </span>
            </div>
          </main>
        </div>
      </div>
    </div>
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
      className="group border-b border-[#e5e5e0] px-5 py-7 transition-colors hover:bg-[#f7f7f5] sm:px-6 lg:border-b-0 lg:border-r lg:last:border-r-0"
    >
      <span className="text-[10px] font-bold tracking-[0.14em] text-[#85857e]">
        {number}
      </span>

      <div className="mt-7 flex items-center justify-between">
        <h3 className="text-base font-bold tracking-tight">{title}</h3>
        <span
          aria-hidden="true"
          className="text-lg text-[#85857e] transition-transform group-hover:translate-x-1 group-hover:text-[#171717]"
        >
          →
        </span>
      </div>

      <p className="mt-2 max-w-xs text-xs leading-6 text-[#5f5f5a]">
        {description}
      </p>
    </Link>
  );
}
