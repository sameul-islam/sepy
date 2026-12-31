"use client";

import { useState } from "react";
import Image from "next/image";
import { MdAdd, MdLockOutline, MdRemove } from "react-icons/md";

import type { CheckoutProduct } from "./checkout-types";
import { formatPrice } from "./checkout-utils";

import type { ShippingQuote } from "@/lib/api-types";

type OrderSummaryProps = {
  products: CheckoutProduct[];
  subtotal: number;
  shippingQuote: ShippingQuote | null;
  quoteLoading: boolean;
  quoteError: string;
  deliveryAreaSelected: boolean;
};

export default function OrderSummary({
  products,
  subtotal,
  shippingQuote,
  quoteLoading,
  quoteError,
  deliveryAreaSelected,
}: OrderSummaryProps) {
  const [expanded, setExpanded] = useState(false);

  const itemCount = products.reduce((total, item) => total + item.quantity, 0);

  const grandTotal = shippingQuote
    ? subtotal + shippingQuote.shippingCharge
    : subtotal;

  return (
    <aside className="order-1 min-w-0 bg-[#F5F5F4] px-5 py-5 lg:order-2 lg:min-h-screen lg:px-10 lg:py-12">
      <div className="mx-auto max-w-130 lg:max-w-110 lg:ml-0 lg:mr-auto lg:sticky lg:top-12">
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls="checkout-order-details"
          onClick={() => setExpanded((current) => !current)}
          className="flex w-full items-center gap-3 text-left lg:hidden"
        >
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className="flex h-12 w-15 shrink-0 items-center">
              {products.length === 1 ? (
                <div className="relative size-11 overflow-hidden rounded-sm border-2 border-[#f5f5f3] bg-white">
                  {products[0].product.images[0] && (
                    <Image
                      src={products[0].product.images[0].url}
                      alt={
                        products[0].product.images[0].alt ||
                        products[0].product.name
                      }
                      fill
                      sizes="44px"
                      className="object-cover"
                    />
                  )}
                </div>
              ) : (
                <div className="relative h-12 w-15">
                  {products.slice(0, 3).map((item, index) => (
                    <div
                      key={item.variant._id}
                      className="absolute top-0 size-11 overflow-hidden rounded-sm border-[3px] border-white bg-white shadow-sm"
                      style={{
                        left: `${index * 7}px`,
                        zIndex: index + 1,
                        transform: `rotate(${
                          index === 0 ? -12 : index === 1 ? 10 : 0
                        }deg)`,
                      }}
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
                </div>
              )}
            </div>

            <div className="min-w-0">
              <p className="text-[14px] font-bold text-text-primary">
                Order Summary
              </p>
              <p className="mt-0.5 text-[11px] font-semibold text-text-secondary">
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
          aria-hidden={!expanded}
          className={`grid transition-[grid-template-rows,opacity,margin] duration-300 ease-in-out lg:mt-0 lg:grid-rows-[1fr] lg:opacity-100 ${
            expanded
              ? "mt-5 grid-rows-[1fr] opacity-100"
              : "mt-0 grid-rows-[0fr] opacity-0 lg:mt-0"
          }`}
        >
          <div className="min-h-0 overflow-hidden">
            <div
              inert={!expanded}
              className="lg:pointer-events-auto! lg:opacity-100!  "
            >
              <div className="mb-6 hidden items-center justify-between lg:flex">
                <h2 className="text-xl font-bold text-text-primary">
                  Order Summary
                </h2>
                <span className="text-sm font-semibold text-accent">
                  {itemCount} {itemCount === 1 ? "item" : "items"}
                </span>
              </div>

              <div className="divide-y divide-[#e4e4df]">
                {products.map(({ product, variant, quantity }) => (
                  <article
                    key={variant._id}
                    className="flex gap-4 py-4 first:pt-0"
                  >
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
                        <p className="text-[12px] font-bold leading-[1.6] text-text-primary">
                          {product.name}
                        </p>

                        <div className="mt-1 space-y-0.5 font-semibold text-[11px] text-text-secondary">
                          {variant.color && <p>Color: {variant.color}</p>}
                          {variant.size && <p>Size: {variant.size}</p>}
                        </div>
                      </div>

                      <p className="shrink-0 text-[12px] font-semibold tabular-nums text-text-primary">
                        {formatPrice(variant.price * quantity)}
                      </p>
                    </div>
                  </article>
                ))}
              </div>

              <div className="mt-5 space-y-3 border-t border-[#deded8] pt-5">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="text-text-secondary font-bold">
                    Subtotal
                  </span>
                  <span className="font-semibold tabular-nums">
                    {formatPrice(subtotal)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-4 text-[12px]">
                  <span className="text-text-secondary font-bold">
                    Delivery Charge
                  </span>

                  <span className="text-right text-[11px] font-semibold">
                    {quoteLoading
                      ? "Calculating..."
                      : shippingQuote
                        ? shippingQuote.freeShippingApplied
                          ? "Free"
                          : formatPrice(shippingQuote.shippingCharge)
                        : quoteError
                          ? "Unavailable"
                          : deliveryAreaSelected
                            ? "Unable to calculate"
                            : "Select delivery area"}
                  </span>
                </div>

                <div className="flex items-center justify-between border-t border-[#deded8] pt-4">
                  <span className="text-[15px] font-bold text-text-primary">
                    Total
                  </span>

                  <span className="text-[18px] font-semibold tabular-nums text-text-primary">
                    {formatPrice(grandTotal)}
                  </span>
                </div>

                {quoteError && (
                  <p className="text-[10px] leading-relaxed font-medium text-red-600">
                    {quoteError}
                  </p>
                )}
              </div>

              <div className="mt-6 flex items-center justify-center gap-2 border-t border-[#deded8] pt-4">
                <MdLockOutline
                  size={15}
                  className="mt-0.5 shrink-0 text-text-secondary"
                />
                <p className="text-[10px] font-semibold leading-[1.7] text-text-secondary">
                  Your order information is handled securely.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
