"use client";

import { useEffect, useMemo, useState } from "react";

import { getProductBySlug } from "@/lib/api";
import { useCartStore } from "@/stores/cart-store";

import type { CheckoutProduct } from "@/components/checkout/checkout-types";

import CheckoutForm from "@/components/checkout/CheckoutForm";
import OrderSummary from "@/components/checkout/OrderSummary";

import {
  CheckoutEmpty,
  CheckoutError,
  CheckoutLoading,
} from "@/components/checkout/CheckoutStates";

export default function CheckoutPage() {
  const items = useCartStore((state) => state.items);
  const hasHydrated = useCartStore((state) => state.hasHydrated);

  const [products, setProducts] = useState<CheckoutProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const itemsKey = useMemo(
    () =>
      JSON.stringify(
        items.map(({ variantId, productSlug, quantity }) => ({
          variantId,
          productSlug,
          quantity,
        })),
      ),
    [items],
  );

  useEffect(() => {
    if (!hasHydrated || items.length === 0) return;

    let cancelled = false;

    async function loadCheckoutProducts() {
      setLoading(true);
      setLoadError("");

      try {
        const cartItems = JSON.parse(itemsKey) as Array<{
          variantId: string;
          productSlug: string;
          quantity: number;
        }>;

        const uniqueSlugs = [
          ...new Set(cartItems.map((item) => item.productSlug)),
        ];

        const results = await Promise.all(
          uniqueSlugs.map((slug) => getProductBySlug(slug)),
        );

        if (cancelled) return;

        const productMap = new Map(
          results.map((product) => [product.slug, product]),
        );

        const checkoutProducts: CheckoutProduct[] = [];

        for (const item of cartItems) {
          const product = productMap.get(item.productSlug);

          const variant = product?.variants.find(
            (entry) => entry._id === item.variantId,
          );

          if (!product || !variant) {
            throw new Error(
              "Some products in your bag are no longer available.",
            );
          }

          if (
            product.status !== "active" ||
            !variant.isActive ||
            variant.stock < item.quantity
          ) {
            throw new Error(
              `${product.name} is currently unavailable or has insufficient stock.`,
            );
          }

          checkoutProducts.push({
            product,
            variant,
            quantity: item.quantity,
          });
        }

        setProducts(checkoutProducts);
      } catch (error) {
        if (!cancelled) {
          setLoadError(
            error instanceof Error
              ? error.message
              : "Unable to load your shopping bag. Please try again.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadCheckoutProducts();

    return () => {
      cancelled = true;
    };
  }, [hasHydrated, items.length, itemsKey]);

  const subtotal = products.reduce(
    (total, item) => total + item.variant.price * item.quantity,
    0,
  );

  if (!hasHydrated || (items.length > 0 && loading)) {
    return <CheckoutLoading />;
  }

  if (items.length === 0) {
    return <CheckoutEmpty />;
  }

  if (loadError) {
    return <CheckoutError message={loadError} />;
  }

  return (
    <main className="fixed inset-0 z-100 h-dvh overflow-y-auto bg-white">
      <div className="mx-auto grid min-h-screen w-full max-w-[1600px] grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(390px,0.85fr)]">
        <OrderSummary products={products} subtotal={subtotal} />

        <CheckoutForm />
      </div>
    </main>
  );
}
