import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Cormorant_Garamond, Manrope } from "next/font/google";
import "./globals.css";
import { CustomerAuthProvider } from "@/context/customer-auth-context";
import CartHydration from "@/components/cart/CartHydration";

const displayFont = Cormorant_Garamond({
  variable: "--font-sepy-display",
  subsets: ["latin"],
  weight: ["500", "600"],
  style: ["normal", "italic"],
});

const sansFont = Manrope({
  variable: "--font-sepy-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "SEPY — style engendered performance & you",
  description:
    "SEPY — a modern fashion and lifestyle brand where style meets performance and you.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${displayFont.variable} ${sansFont.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <CustomerAuthProvider>
          <CartHydration />
          {children}
        </CustomerAuthProvider>
      </body>
    </html>
  );
}
