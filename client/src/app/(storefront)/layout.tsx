import type { ReactNode } from "react";
import Header from "@/components/site/navbar/Header";
import Footer from "@/components/site/Footer";

export default function StorefrontLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <>
      <Header />
      {children}
      <Footer />
    </>
  );
}
