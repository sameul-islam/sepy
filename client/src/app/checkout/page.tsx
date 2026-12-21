"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { MdArrowBack, MdArrowForward, MdLockOutline } from "react-icons/md";

import { getProductBySlug } from "@/lib/api";
import type { ProductDetail, ProductVariant } from "@/lib/api-types";
import { useCartStore } from "@/stores/cart-store";

type CheckoutProduct = {
  product: ProductDetail;
  variant: ProductVariant;
  quantity: number;
};

const divisions = [
  "Barishal",
  "Chattogram",
  "Dhaka",
  "Khulna",
  "Mymensingh",
  "Rajshahi",
  "Rangpur",
  "Sylhet",
];

function formatPrice(price: number) {
  return `৳ ${price.toLocaleString("en-BD")}`;
}

function FormField({
  label,
  name,
  type = "text",
  placeholder,
  required = true,
}: {
  label: string;
  name: string;
  type?: string;
  placeholder?: string;
  required?: boolean;
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-[11px] font-semibold uppercase tracking-widest text-text-secondary">
        {label}
        {!required && (
          <span className="ml-1 font-normal normal-case tracking-normal text-text-muted">
            (Optional)
          </span>
        )}
      </span>

      <input
        type={type}
        name={name}
        placeholder={placeholder}
        required={required}
        className="h-12 w-full border border-border bg-white px-4 text-sm text-text-primary outline-none transition-colors placeholder:text-text-muted focus:border-text-primary"
      />
    </label>
  );
}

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
        if (!cancelled) setLoading(false);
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
    return (
      <main className="flex min-h-[65vh] flex-1 items-center justify-center bg-white">
        <div className="text-center">
          <div className="mx-auto size-7 animate-spin rounded-full border-2 border-border border-t-text-primary" />
          <p className="mt-4 text-[10px] font-semibold uppercase tracking-[0.16em] text-text-muted">
            Preparing your checkout
          </p>
        </div>
      </main>
    );
  }

  if (items.length === 0) {
    return (
      <main className="flex min-h-[65vh] flex-1 items-center justify-center bg-white px-5">
        <div className="max-w-sm text-center">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-text-muted">
            SEPY
          </p>

          <h1 className="mt-4 font-display text-4xl text-text-primary">
            Your Bag Is Empty
          </h1>

          <p className="mt-3 text-sm leading-6 text-text-secondary">
            Add something you love to your bag before proceeding to checkout.
          </p>

          <Link
            href="/"
            className="mt-7 inline-flex min-h-12 items-center gap-2 bg-text-primary px-7 text-xs font-semibold uppercase tracking-[0.12em] text-white transition-colors hover:bg-accent"
          >
            Continue Shopping
            <MdArrowForward size={17} />
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 bg-white px-5 py-12 sm:px-8 sm:py-16">
      <div className="mx-auto w-full max-w-275">
        <div className="mb-10">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-text-secondary transition-colors hover:text-text-primary"
          >
            <MdArrowBack size={16} />
            Continue Shopping
          </Link>

          <p className="mt-8 text-[10px] font-semibold uppercase tracking-[0.2em] text-text-muted">
            SEPY / Checkout
          </p>

          <h1 className="mt-2 font-display text-4xl font-medium text-text-primary sm:text-5xl">
            Complete Your Order
          </h1>

          <p className="mt-3 text-sm text-text-secondary">
            Enter your delivery details to continue.
          </p>
        </div>

        {loadError ? (
          <div
            role="alert"
            className="border border-border bg-surface px-5 py-6"
          >
            <p className="text-sm font-semibold text-text-primary">
              Unable to prepare your order
            </p>

            <p className="mt-2 text-sm text-text-secondary">{loadError}</p>

            <Link
              href="/"
              className="mt-5 inline-block text-xs font-semibold uppercase tracking-wider underline underline-offset-4"
            >
              Return to shopping
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-[1fr_390px] lg:gap-16">
            <form className="min-w-0 space-y-12">
              <section>
                <div className="mb-6 flex items-center justify-between border-b border-border pb-4">
                  <h2 className="text-base font-bold text-text-primary">
                    Contact Information
                  </h2>

                  <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                    Guest Checkout
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <FormField
                    label="Full Name"
                    name="fullName"
                    placeholder="Enter your full name"
                  />

                  <FormField
                    label="Phone Number"
                    name="phone"
                    type="tel"
                    placeholder="01XXXXXXXXX"
                  />

                  <div className="sm:col-span-2">
                    <FormField
                      label="Email Address"
                      name="email"
                      type="email"
                      placeholder="Your email address"
                      required={false}
                    />
                  </div>
                </div>
              </section>

              <section>
                <div className="mb-6 border-b border-border pb-4">
                  <h2 className="text-base font-bold text-text-primary">
                    Delivery Address
                  </h2>

                  <p className="mt-2 text-xs text-text-secondary">
                    Where should we deliver your order?
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-2 block text-[11px] font-semibold uppercase tracking-widest text-text-secondary">
                      Division
                    </span>

                    <select
                      name="division"
                      required
                      defaultValue=""
                      className="h-12 w-full border border-border bg-white px-4 text-sm text-text-primary outline-none focus:border-text-primary"
                    >
                      <option value="" disabled>
                        Select division
                      </option>

                      {divisions.map((division) => (
                        <option key={division} value={division}>
                          {division}
                        </option>
                      ))}
                    </select>
                  </label>

                  <FormField
                    label="District"
                    name="district"
                    placeholder="Enter district"
                  />

                  <FormField
                    label="Area / Thana"
                    name="area"
                    placeholder="Enter area or thana"
                  />

                  <div className="sm:col-span-2">
                    <label className="block">
                      <span className="mb-2 block text-[11px] font-semibold uppercase tracking-widest text-text-secondary">
                        Full Address
                      </span>

                      <textarea
                        name="address"
                        required
                        rows={3}
                        placeholder="House, road, village and other address details"
                        className="w-full resize-y border border-border bg-white px-4 py-3 text-sm text-text-primary outline-none transition-colors placeholder:text-text-muted focus:border-text-primary"
                      />
                    </label>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block">
                      <span className="mb-2 block text-[11px] font-semibold uppercase tracking-widest text-text-secondary">
                        Delivery Note
                        <span className="ml-1 font-normal normal-case tracking-normal text-text-muted">
                          (Optional)
                        </span>
                      </span>

                      <textarea
                        name="deliveryNote"
                        rows={2}
                        placeholder="Any additional instructions for delivery"
                        className="w-full resize-y border border-border bg-white px-4 py-3 text-sm text-text-primary outline-none transition-colors placeholder:text-text-muted focus:border-text-primary"
                      />
                    </label>
                  </div>
                </div>
              </section>

              <section>
                <div className="mb-6 border-b border-border pb-4">
                  <h2 className="text-base font-bold text-text-primary">
                    Payment Method
                  </h2>
                </div>

                <label className="flex cursor-pointer items-center gap-4 border border-text-primary bg-surface px-5 py-5">
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="cod"
                    defaultChecked
                    className="size-4 accent-text-primary"
                  />

                  <div className="flex-1">
                    <p className="text-sm font-semibold text-text-primary">
                      Cash on Delivery
                    </p>

                    <p className="mt-1 text-xs text-text-secondary">
                      Pay when your order is delivered.
                    </p>
                  </div>
                </label>
              </section>

              <div className="border-t border-border pt-6">
                <button
                  type="button"
                  disabled
                  className="flex min-h-13 w-full items-center justify-center gap-2 bg-text-primary px-6 text-xs font-semibold uppercase tracking-[0.14em] text-white opacity-50"
                >
                  Place Order
                  <MdArrowForward size={17} />
                </button>

                <p className="mt-3 text-center text-[11px] leading-5 text-text-muted">
                  Order placement will be available after the secure order
                  processing system is connected.
                </p>
              </div>
            </form>

            <aside className="h-fit border border-border bg-white lg:sticky lg:top-8">
              <div className="border-b border-border px-5 py-5">
                <h2 className="text-sm font-bold text-text-primary">
                  Order Summary
                </h2>

                <p className="mt-1 text-xs text-text-secondary">
                  {products.length}{" "}
                  {products.length === 1 ? "product" : "products"} in your bag
                </p>
              </div>

              <div className="max-h-100 divide-y divide-border overflow-y-auto px-5">
                {products.map(({ product, variant, quantity }) => (
                  <article key={variant._id} className="flex gap-4 py-5">
                    <div className="relative aspect-3/4 w-20 shrink-0 overflow-hidden bg-surface">
                      {product.images[0] && (
                        <Image
                          src={product.images[0].url}
                          alt={product.images[0].alt || product.name}
                          fill
                          sizes="80px"
                          className="object-cover"
                        />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold leading-5 text-text-primary">
                        {product.name}
                      </p>

                      <div className="mt-1 space-y-1 text-[11px] text-text-secondary">
                        {variant.color && <p>Color: {variant.color}</p>}
                        {variant.size && <p>Size: {variant.size}</p>}
                        <p>Quantity: {quantity}</p>
                      </div>

                      <p className="mt-2 text-xs font-bold text-text-primary">
                        {formatPrice(variant.price * quantity)}
                      </p>
                    </div>
                  </article>
                ))}
              </div>

              <div className="space-y-3 border-t border-border px-5 py-5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-text-secondary">Subtotal</span>
                  <span className="font-semibold text-text-primary">
                    {formatPrice(subtotal)}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-text-secondary">Delivery Charge</span>
                  <span className="text-text-secondary">
                    Calculated at order confirmation
                  </span>
                </div>

                <div className="flex items-center justify-between border-t border-border pt-4">
                  <span className="text-sm font-bold text-text-primary">
                    Total
                  </span>

                  <span className="text-lg font-bold text-text-primary">
                    {formatPrice(subtotal)}
                    <span className="ml-1 text-[10px] font-normal text-text-muted">
                      + delivery
                    </span>
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 border-t border-border bg-surface px-5 py-4">
                <MdLockOutline size={16} className="text-text-secondary" />

                <p className="text-[10px] leading-5 text-text-secondary">
                  Your order details will be handled securely.
                </p>
              </div>
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}
