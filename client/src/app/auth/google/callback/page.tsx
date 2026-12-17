"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { useCustomerAuth } from "@/context/customer-auth-context";

export default function GoogleAuthCallbackPage() {
  const router = useRouter();
  const { status } = useCustomerAuth();

  useEffect(() => {
    if (status === "authenticated") {
      router.replace("/account");
      router.refresh();
      return;
    }

    if (status === "unauthenticated") {
      router.replace("/login?googleAuth=failed");
    }
  }, [status, router]);

  return (
    <main className="flex flex-1 items-center justify-center bg-white px-5 py-24">
      <div className="flex flex-col items-center text-center">
        <div
          className="h-8 w-8 animate-spin rounded-full border-2 border-[#e5e5e0] border-t-[#171717]"
          aria-hidden="true"
        />
        <h1 className="mt-7 text-lg font-bold tracking-[-0.03em] text-[#171717]">
          Completing your sign in
        </h1>
        <p className="mt-2 text-xs font-medium text-[#85857e]">
          Please wait while we securely connect your SEPY account.
        </p>
      </div>
    </main>
  );
}
