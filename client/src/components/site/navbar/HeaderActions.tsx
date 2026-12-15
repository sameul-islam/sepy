import Link from "next/link";
import { AiOutlineShopping } from "react-icons/ai";
import { IoBookmarkOutline } from "react-icons/io5";

import { PiUser } from "react-icons/pi";

export default function HeaderActions() {
  return (
    <div className="flex items-center justify-end gap-1">
      <Link
        href="/wishlist"
        aria-label="WishList"
        className="hidden sm:flex h-10 w-10 items-center justify-center transition-opacity duration-300 hover:opacity-60"
      >
        <IoBookmarkOutline
          aria-hidden="true"
          className="h-4.75 w-4.75"
          strokeWidth={1.35}
        />
      </Link>

      <Link
        href="/account"
        aria-label="Account"
        className="flex h-10 w-10 items-center justify-center transition-opacity duration-300 hover:opacity-60"
      >
        <PiUser
          aria-hidden="true"
          className="h-4.75 w-4.75"
          strokeWidth={1.35}
        />
      </Link>

      <Link
        href="/cart"
        aria-label="Shopping bag"
        className="flex h-10 w-10 items-center justify-center transition-opacity duration-300 hover:opacity-60"
      >
        <AiOutlineShopping
          aria-hidden="true"
          className="h-5 w-5"
          strokeWidth={1.35}
        />
      </Link>
    </div>
  );
}
