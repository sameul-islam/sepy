"use client";

import Link from "next/link";
import { AiOutlineShopping } from "react-icons/ai";
import { IoBookmarkOutline } from "react-icons/io5";
import { PiUser } from "react-icons/pi";

import { useCartStore } from "@/stores/cart-store";

export default function HeaderActions() {
  const items = useCartStore((state) => state.items);
  const openDrawer = useCartStore((state) => state.openDrawer);

  const itemCount = items.reduce((total, item) => total + item.quantity, 0);

  return (
    <div className="flex items-center justify-end gap-1">
      <Link
        href="/wishlist"
        aria-label="WishList"
        className="hidden h-10 w-10 items-center justify-center transition-opacity duration-300 hover:opacity-60 sm:flex"
      >
        <IoBookmarkOutline
          aria-hidden="true"
          className="h-5 w-5"
          strokeWidth={1.35}
        />
      </Link>

      <Link
        href="/account"
        aria-label="Account"
        className="flex h-10 w-10 items-center justify-center transition-opacity duration-300 hover:opacity-60"
      >
        <PiUser aria-hidden="true" className="h-5 w-5" strokeWidth={1.35} />
      </Link>

      <button
        type="button"
        onClick={openDrawer}
        aria-label={`Shopping bag, ${itemCount} items`}
        aria-haspopup="dialog"
        className="relative flex h-10 w-10 cursor-pointer items-center justify-center transition-opacity duration-300 hover:opacity-60"
      >
        <AiOutlineShopping
          aria-hidden="true"
          className="h-5.75 w-5.75"
          strokeWidth={1.35}
        />

        {itemCount > 0 && (
          <span className="absolute right-0 top-0 flex size-4 min-w-4 items-center justify-center rounded-full bg-[#171717] px-0.5 text-[9px] font-semibold leading-none text-white">
            {itemCount > 99 ? "99+" : itemCount}
          </span>
        )}
      </button>
    </div>
  );
}
