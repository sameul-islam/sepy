"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { MdArrowBack, MdDeleteOutline } from "react-icons/md";

import { getProductBySlug } from "@/lib/api";
import type { ProductDetail, ProductVariant } from "@/lib/api-types";
import { useCartStore } from "@/stores/cart-store";

type CartProduct = {
  product: ProductDetail;
  variant: ProductVariant;
};

function formatPrice(price: number) {
  return `৳ ${price.toLocaleString("en-BD")}`;
}

export default function CartPageClient() {
  const items = useCartStore((state) => state.items);
  const hasHydrated = useCartStore((state) => state.hasHydrated);
  const updateQuantity = useCartStore((state) => state.updateQuantity);
  const removeItem = useCartStore((state) => state.removeItem);

  const [products, setProducts] = useState<CartProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    if (!hasHydrated) return;

    let cancelled = false;

    async function loadCartProducts() {
      setLoading(true);
      setLoadError(false);

      try {
        const uniqueSlugs = Array.from(
          new Set(items.map((item) => item.productSlug)),
        );

        const results = await Promise.allSettled(
          uniqueSlugs.map((slug) => getProductBySlug(slug)),
        );

        if (cancelled) return;

        const productMap = new Map<string, ProductDetail>();

        results.forEach((result) => {
          if (result.status === "fulfilled") {
            productMap.set(result.value.slug, result.value);
          }
        });

        const cartProducts: CartProduct[] = [];

        items.forEach((item) => {
          const product = productMap.get(item.productSlug);

          if (!product) return;

          const variant = product.variants.find(
            (entry) => entry._id === item.variantId,
          );

          if (!variant) return;

          cartProducts.push({ product, variant });
        });

        setProducts(cartProducts);

        setLoadError(results.some((result) => result.status === "rejected"));
      } catch {
        if (!cancelled) {
          setLoadError(true);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadCartProducts();

    return () => {
      cancelled = true;
    };
  }, [hasHydrated, items]);

  const subtotal = products.reduce((total, entry) => {
    const cartItem = items.find((item) => item.variantId === entry.variant._id);

    return total + entry.variant.price * (cartItem?.quantity ?? 0);
  }, 0);

  if (!hasHydrated || loading) {
    return (
      <main className="mx-auto w-full max-w-7xl px-4 pb-20 pt-24 sm:px-6 lg:px-8">
        <p className="text-sm text-text-secondary">Loading your bag...</p>
      </main>
    );
  }

  if (items.length === 0) {
    return (
      <main className="mx-auto flex min-h-[55vh] w-full max-w-7xl flex-col items-center justify-center px-4 py-20 text-center">
        <h1 className="font-display text-4xl font-medium text-text-primary sm:text-5xl">
          Your Bag Is Empty
        </h1>

        <p className="mt-4 max-w-md text-sm leading-6 text-text-secondary">
          Discover something you love and add it to your bag.
        </p>

        <Link
          href="/products"
          className="mt-8 inline-flex min-h-12 items-center justify-center bg-text-primary px-8 text-xs font-semibold uppercase tracking-[0.14em] text-white transition-colors hover:bg-accent"
        >
          Continue Shopping
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-7xl px-4 pb-20 pt-16 sm:px-6 lg:px-8 lg:pt-20">
      <div className="mb-10 border-b border-border pb-6">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-text-muted">
          Your Selection
        </p>

        <h1 className="font-display text-4xl font-medium tracking-tight text-text-primary sm:text-5xl">
          Shopping Bag
        </h1>

        <p className="mt-3 text-sm text-text-secondary">
          {items.length} {items.length === 1 ? "item" : "items"} in your bag
        </p>
      </div>

      {loadError && (
        <div
          role="alert"
          className="mb-6 border border-border bg-black/3 px-4 py-3 text-sm text-text-secondary"
        >
          Some product information could not be loaded. Please refresh the page
          and try again.
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-16">
        {/* Cart Items */}
        <section aria-label="Shopping bag items">
          <div className="divide-y divide-border">
            {items.map((item) => {
              const entry = products.find(
                (product) => product.variant._id === item.variantId,
              );

              if (!entry) {
                return (
                  <div
                    key={item.variantId}
                    className="flex items-center justify-between gap-4 py-6"
                  >
                    <div>
                      <p className="text-sm font-semibold text-text-primary">
                        Product unavailable
                      </p>

                      <p className="mt-1 text-xs text-text-secondary">
                        This item is no longer available.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeItem(item.variantId)}
                      className="text-xs font-semibold text-text-secondary underline underline-offset-4 hover:text-text-primary"
                    >
                      Remove
                    </button>
                  </div>
                );
              }

              const { product, variant } = entry;

              const image = product.images[0];

              const stock = Math.max(0, variant.stock);

              const unavailable = !variant.isActive || stock < 1;

              return (
                <article
                  key={item.variantId}
                  className="flex gap-4 py-6 sm:gap-6"
                >
                  <Link
                    href={`/products/${product.slug}`}
                    className="relative aspect-3/4 w-28 shrink-0 overflow-hidden bg-black/3 sm:w-36"
                  >
                    {image && (
                      <Image
                        src={image.url}
                        alt={image.alt || product.name}
                        fill
                        sizes="(max-width: 640px) 112px, 144px"
                        className="object-cover"
                      />
                    )}
                  </Link>

                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          href={`/products/${product.slug}`}
                          className="text-sm font-semibold text-text-primary transition-colors hover:text-accent sm:text-base"
                        >
                          {product.name}
                        </Link>

                        <div className="mt-2 space-y-1 text-xs text-text-secondary">
                          {variant.color && (
                            <p className="capitalize">Color: {variant.color}</p>
                          )}

                          {variant.size && <p>Size: {variant.size}</p>}
                        </div>
                      </div>

                      <p className="shrink-0 text-sm font-semibold text-text-primary">
                        {formatPrice(variant.price * item.quantity)}
                      </p>
                    </div>

                    {unavailable && (
                      <p className="mt-3 text-xs font-semibold text-red-700">
                        Currently unavailable
                      </p>
                    )}

                    {!unavailable && item.quantity > stock && (
                      <p className="mt-3 text-xs text-red-700">
                        Only {stock} available. Please update quantity.
                      </p>
                    )}

                    <div className="mt-auto flex items-center justify-between gap-3 pt-5">
                      <div className="flex h-9 items-center border border-border">
                        <button
                          type="button"
                          aria-label="Decrease quantity"
                          disabled={unavailable || item.quantity <= 1}
                          onClick={() =>
                            updateQuantity(
                              item.variantId,
                              item.quantity - 1,
                              stock,
                            )
                          }
                          className="flex h-full w-9 items-center justify-center text-text-primary transition-colors hover:bg-black/4 disabled:cursor-not-allowed disabled:opacity-30"
                        >
                          −
                        </button>

                        <span className="min-w-8 text-center text-xs font-semibold text-text-primary">
                          {item.quantity}
                        </span>

                        <button
                          type="button"
                          aria-label="Increase quantity"
                          disabled={unavailable || item.quantity >= stock}
                          onClick={() =>
                            updateQuantity(
                              item.variantId,
                              item.quantity + 1,
                              stock,
                            )
                          }
                          className="flex h-full w-9 items-center justify-center text-text-primary transition-colors hover:bg-black/4 disabled:cursor-not-allowed disabled:opacity-30"
                        >
                          +
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeItem(item.variantId)}
                        aria-label={`Remove ${product.name} from bag`}
                        className="flex items-center gap-1 text-xs text-text-secondary transition-colors hover:text-text-primary"
                      >
                        <MdDeleteOutline size={17} />
                        Remove
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <Link
            href="/products"
            className="mt-7 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-text-secondary transition-colors hover:text-text-primary"
          >
            <MdArrowBack size={17} />
            Continue Shopping
          </Link>
        </section>

        {/* Order Summary */}
        <aside className="border border-border p-5 sm:p-7 lg:sticky lg:top-24">
          <h2 className="text-sm font-bold uppercase tracking-[0.12em] text-text-primary">
            Order Summary
          </h2>

          <div className="mt-6 flex items-center justify-between gap-4 border-b border-border pb-5 text-sm">
            <span className="text-text-secondary">Subtotal</span>

            <span className="font-semibold text-text-primary">
              {formatPrice(subtotal)}
            </span>
          </div>

          <p className="mt-5 text-xs leading-5 text-text-secondary">
            Delivery charges and applicable discounts will be calculated during
            checkout.
          </p>

          <button
            type="button"
            disabled
            className="mt-7 flex min-h-12 w-full cursor-not-allowed items-center justify-center bg-black/30 px-6 text-xs font-semibold uppercase tracking-[0.14em] text-white"
          >
            Checkout — Coming Soon
          </button>
        </aside>
      </div>
    </main>
  );
}
