"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import {
  MdAdd,
  MdArrowForward,
  MdInfoOutline,
  MdLockOutline,
  MdRemove,
} from "react-icons/md";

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
    <label className="block min-w-0">
      <span className="mb-2 block text-[11px] font-semibold tracking-wide text-text-secondary">
        {label}
        {!required && (
          <span className="ml-1 font-normal text-text-muted">(Optional)</span>
        )}
      </span>

      <input
        type={type}
        name={name}
        placeholder={placeholder}
        required={required}
        className="sepy-checkout-control h-12.5 w-full rounded-[3px] border border-[#deded8] bg-white px-3.5 text-[13px] text-text-primary placeholder:text-[#999992] transition-colors hover:border-[#aaa9a1] focus:border-text-primary focus:outline-none focus-visible:outline-none"
      />
    </label>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mb-5 text-[15px] font-semibold tracking-[-0.02em] text-text-primary">
      {children}
    </h2>
  );
}

function OrderSummary({
  products,
  subtotal,
}: {
  products: CheckoutProduct[];
  subtotal: number;
}) {
  const [expanded, setExpanded] = useState(false);

  const itemCount = products.reduce((total, item) => total + item.quantity, 0);

  return (
    <aside className="order-1 min-w-0 bg-[#f5f5f3] px-5 py-5 sm:px-8 lg:order-2 lg:min-h-screen lg:px-10 lg:py-16 xl:px-14">
      <div className="mx-auto max-w-120 lg:sticky lg:top-12">
        {/* Mobile compact summary */}
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls="checkout-order-details"
          onClick={() => setExpanded((current) => !current)}
          className="flex w-full items-center gap-3 text-left lg:hidden"
        >
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className="flex shrink-0 items-center pl-1">
              {products.slice(0, 3).map((item, index) => (
                <div
                  key={item.variant._id}
                  className="relative -ml-1.5 size-11 overflow-hidden rounded-sm border-2 border-[#f5f5f3] bg-white"
                  style={{ zIndex: 3 - index }}
                >
                  {item.product.images[0] && (
                    <Image
                      src={item.product.images[0].url}
                      alt={item.product.images[0].alt || item.product.name}
                      fill
                      sizes="44px"
                      className="object-cover"
                    />
                  )}
                </div>
              ))}
              {products.length > 3 && (
                <span className="-ml-1 flex size-11 items-center justify-center rounded-sm border-2 border-[#f5f5f3] bg-white text-[11px] font-semibold">
                  +{products.length - 3}
                </span>
              )}
            </div>

            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-text-primary">
                Order Summary
              </p>
              <p className="mt-0.5 text-[11px] text-text-secondary">
                {itemCount} {itemCount === 1 ? "item" : "items"}
              </p>
            </div>
          </div>

          <span className="shrink-0 text-[14px] font-semibold tabular-nums text-text-primary">
            {formatPrice(subtotal)}
          </span>

          <span className="flex size-8 shrink-0 items-center justify-center">
            {expanded ? <MdRemove size={20} /> : <MdAdd size={20} />}
          </span>
        </button>

        {/* Full order summary */}
        <div
          id="checkout-order-details"
          className={`${expanded ? "mt-5 block" : "hidden"} lg:mt-0 lg:block`}
        >
          <div className="mb-6 hidden items-center justify-between lg:flex">
            <h2 className="text-base font-semibold text-text-primary">
              Order Summary
            </h2>
            <span className="text-xs text-text-secondary">
              {itemCount} {itemCount === 1 ? "item" : "items"}
            </span>
          </div>

          <div className="divide-y divide-[#e4e4df]">
            {products.map(({ product, variant, quantity }) => (
              <article key={variant._id} className="flex gap-4 py-4 first:pt-0">
                <div className="relative aspect-3/4 w-17 shrink-0 overflow-hidden rounded-[3px] bg-white">
                  {product.images[0] && (
                    <Image
                      src={product.images[0].url}
                      alt={product.images[0].alt || product.name}
                      fill
                      sizes="68px"
                      className="object-cover"
                    />
                  )}

                  <span className="absolute -right-0.5 -top-0.5 flex size-5 items-center justify-center rounded-full bg-text-primary text-[10px] font-semibold text-white">
                    {quantity}
                  </span>
                </div>

                <div className="flex min-w-0 flex-1 items-start justify-between gap-3 pt-1">
                  <div className="min-w-0">
                    <p className="text-[12px] font-semibold leading-[1.6] text-text-primary">
                      {product.name}
                    </p>

                    <div className="mt-1 space-y-0.5 text-[11px] text-text-secondary">
                      {variant.color && <p>Color: {variant.color}</p>}
                      {variant.size && <p>Size: {variant.size}</p>}
                    </div>
                  </div>

                  <p className="shrink-0 text-[12px] font-medium tabular-nums text-text-primary">
                    {formatPrice(variant.price * quantity)}
                  </p>
                </div>
              </article>
            ))}
          </div>

          <div className="mt-5 space-y-3 border-t border-[#deded8] pt-5">
            <div className="flex items-center justify-between text-[12px]">
              <span className="text-text-secondary">Subtotal</span>
              <span className="font-medium tabular-nums text-text-primary">
                {formatPrice(subtotal)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-4 text-[12px]">
              <span className="text-text-secondary">Delivery Charge</span>
              <span className="text-right text-[11px] text-text-secondary">
                To be confirmed
              </span>
            </div>

            <div className="flex items-center justify-between border-t border-[#deded8] pt-4">
              <span className="text-[14px] font-semibold text-text-primary">
                Total
              </span>
              <span className="text-[18px] font-semibold tabular-nums text-text-primary">
                {formatPrice(subtotal)}
                <span className="ml-1 text-[10px] font-normal text-text-secondary">
                  + delivery
                </span>
              </span>
            </div>
          </div>

          <div className="mt-6 flex items-start gap-2 border-t border-[#deded8] pt-4">
            <MdLockOutline
              size={15}
              className="mt-0.5 shrink-0 text-text-secondary"
            />
            <p className="text-[10px] leading-[1.7] text-text-secondary">
              Your order information is handled securely.
            </p>
          </div>
        </div>
      </div>
    </aside>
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
      <main className="fixed inset-0 z-100 min-h-screen overflow-y-auto bg-white flex items-center justify-center">
        <div className="text-center">
          <div className="mx-auto size-7 animate-spin rounded-full border-2 border-border border-t-text-primary" />
          <p className="mt-4 text-[11px] tracking-wide text-text-secondary">
            Preparing checkout
          </p>
        </div>
      </main>
    );
  }

  if (items.length === 0) {
    return (
      <main className="fixed inset-0 z-100 min-h-screen overflow-y-auto bg-white flex items-center justify-center px-5">
        <div className="text-center">
          <p className="font-display text-3xl text-text-primary">
            Your Bag Is Empty
          </p>
        </div>
      </main>
    );
  }

  if (loadError) {
    return (
      <main className="fixed inset-0 z-100 min-h-screen overflow-y-auto bg-white flex items-center justify-center px-5">
        <div role="alert" className="max-w-md text-center">
          <h1 className="text-lg font-semibold text-text-primary">
            Unable to prepare your order
          </h1>
          <p className="mt-3 text-sm leading-6 text-text-secondary">
            {loadError}
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="fixed inset-0 z-100 h-dvh overflow-y-auto bg-white">
      <div className="mx-auto grid min-h-screen w-full max-w-[1600px] grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(390px,0.85fr)]">
        {/* Order summary appears first on mobile */}
        <OrderSummary products={products} subtotal={subtotal} />

        {/* Checkout form */}
        <section className="order-2 min-w-0 bg-white px-5 py-8 sm:px-10 sm:py-12 lg:order-1 lg:px-12 lg:py-16 xl:px-20">
          <div className="mx-auto w-full max-w-140">
            <div className="mb-10">
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-text-muted">
                SEPY
              </p>
              <h1 className="mt-3 font-display text-[38px] font-medium leading-tight tracking-[-0.035em] text-text-primary sm:text-[44px]">
                Checkout
              </h1>
            </div>

            <form className="space-y-10">
              <section>
                <SectionTitle>Contact Information</SectionTitle>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <FormField
                    label="Full Name"
                    name="fullName"
                    placeholder="Your full name"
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
                <SectionTitle>Delivery Address</SectionTitle>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <label className="block min-w-0">
                    <span className="mb-2 block text-[11px] font-semibold tracking-wide text-text-secondary">
                      Division
                    </span>

                    <div className="relative">
                      <select
                        name="division"
                        required
                        defaultValue=""
                        className="sepy-checkout-control h-12.5 w-full appearance-none rounded-[3px] border border-[#deded8] bg-white px-3.5 pr-10 text-[13px] text-text-primary transition-colors hover:border-[#aaa9a1] focus:border-text-primary focus:outline-none focus-visible:outline-none"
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

                      <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center">
                        <MdAdd
                          size={17}
                          className="rotate-45 text-text-secondary"
                        />
                      </span>
                    </div>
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
                      <span className="mb-2 block text-[11px] font-semibold tracking-wide text-text-secondary">
                        Full Address
                      </span>
                      <textarea
                        name="address"
                        required
                        rows={3}
                        placeholder="House, road, village and other address details"
                        className="sepy-checkout-control w-full resize-y rounded-[3px] border border-[#deded8] bg-white px-3.5 py-3 text-[13px] text-text-primary placeholder:text-[#999992] transition-colors hover:border-[#aaa9a1] focus:border-text-primary focus:outline-none focus-visible:outline-none"
                      />
                    </label>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block">
                      <span className="mb-2 block text-[11px] font-semibold tracking-wide text-text-secondary">
                        Delivery Note
                        <span className="ml-1 font-normal text-text-muted">
                          (Optional)
                        </span>
                      </span>
                      <textarea
                        name="deliveryNote"
                        rows={2}
                        placeholder="Additional delivery instructions"
                        className="sepy-checkout-control w-full resize-y rounded-[3px] border border-[#deded8] bg-white px-3.5 py-3 text-[13px] text-text-primary placeholder:text-[#999992] transition-colors hover:border-[#aaa9a1] focus:border-text-primary focus:outline-none focus-visible:outline-none"
                      />
                    </label>
                  </div>
                </div>
              </section>

              {/* COD advance payment notice */}
              <section className="rounded-[3px] border border-[#e5e5e0] bg-[#f7f7f5] p-4 sm:p-5">
                <div className="flex items-start gap-3">
                  <MdInfoOutline
                    size={20}
                    className="mt-0.5 shrink-0 text-text-primary"
                  />
                  <div>
                    <h2 className="text-[13px] font-semibold text-text-primary">
                      অর্ডার নিশ্চিতকরণ সংক্রান্ত গুরুত্বপূর্ণ তথ্য
                    </h2>
                    <p className="mt-2 text-[12px] leading-[1.9] text-text-secondary">
                      আপনার অর্ডারটি নিশ্চিত করতে নির্ধারিত অগ্রিম অর্থ প্রদান
                      করতে হবে। অর্ডারটি দ্রুত ও নির্ভুলভাবে প্রসেস করার জন্য
                      আমাদের প্রতিনিধি ফোন ও WhatsApp-এর মাধ্যমে আপনার সঙ্গে
                      যোগাযোগ করবেন এবং অগ্রিম পেমেন্টের পদ্ধতি জানিয়ে দেবেন।
                      অনুগ্রহ করে আমাদের কলটি রিসিভ করে অর্ডারটি নিশ্চিত করুন।
                    </p>
                  </div>
                </div>
              </section>

              <section>
                <SectionTitle>Payment Method</SectionTitle>

                <label className="flex cursor-pointer items-center gap-3 rounded-[3px] border border-text-primary bg-[#fafaf9] px-4 py-4">
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="cod"
                    defaultChecked
                    className="size-4 accent-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text-primary"
                  />

                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-semibold text-text-primary">
                      Cash on Delivery
                    </span>
                    <span className="mt-1 block text-[11px] text-text-secondary">
                      Pay the remaining amount when your order is delivered.
                    </span>
                  </span>
                </label>
              </section>

              <div className="border-t border-[#e5e5e0] pt-6">
                <button
                  type="button"
                  disabled
                  className="flex min-h-13 w-full items-center justify-center gap-2 rounded-xs bg-text-primary px-6 text-[12px] font-semibold uppercase tracking-[0.13em] text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Place Order
                  <MdArrowForward size={17} />
                </button>
              </div>
            </form>
          </div>
        </section>
      </div>
    </main>
  );
}
