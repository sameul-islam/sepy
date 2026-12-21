"use client";

import { useState } from "react";
import Image from "next/image";
import { MdAdd, MdLockOutline, MdRemove } from "react-icons/md";

import type { CheckoutProduct } from "./checkout-types";
import { formatPrice } from "./checkout-utils";

type OrderSummaryProps = {
  products: CheckoutProduct[];
  subtotal: number;
};

export default function OrderSummary({
  products,
  subtotal,
}: OrderSummaryProps) {
  const [expanded, setExpanded] = useState(false);

  const itemCount = products.reduce((total, item) => total + item.quantity, 0);

  return (
    <aside className="order-1 min-w-0 bg-[#f5f5f3] px-5 py-5 sm:px-8 lg:order-2 lg:min-h-screen lg:px-10 lg:py-16 xl:px-14">
      <div className="mx-auto max-w-120 lg:sticky lg:top-12">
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
