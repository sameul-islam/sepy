"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type AnimationEvent,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MdDeleteOutline } from "react-icons/md";

import { getProductBySlug } from "@/lib/api";
import type { ProductDetail, ProductVariant } from "@/lib/api-types";
import { useCartStore } from "@/stores/cart-store";
import { GrClose } from "react-icons/gr";
import { FaOpencart } from "react-icons/fa6";
import { AiOutlineMinus, AiOutlinePlus } from "react-icons/ai";

type CartProduct = {
  product: ProductDetail;
  variant: ProductVariant;
};

function formatPrice(price: number) {
  return `৳ ${price.toLocaleString("en-BD")}`;
}

export default function ShoppingBagDrawer() {
  const router = useRouter();

  const items = useCartStore((state) => state.items);
  const hasHydrated = useCartStore((state) => state.hasHydrated);
  const isOpen = useCartStore((state) => state.isDrawerOpen);
  const closeDrawer = useCartStore((state) => state.closeDrawer);
  const updateQuantity = useCartStore((state) => state.updateQuantity);
  const removeItem = useCartStore((state) => state.removeItem);

  const drawerRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const [products, setProducts] = useState<CartProduct[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [previousIsOpen, setPreviousIsOpen] = useState(isOpen);

  const slugKey = Array.from(new Set(items.map((item) => item.productSlug)))
    .sort()
    .join("|");

  const itemsKey = JSON.stringify(
    items
      .map(({ variantId, productSlug }) => ({ variantId, productSlug }))
      .sort((a, b) => a.variantId.localeCompare(b.variantId)),
  );

  if (isOpen !== previousIsOpen) {
    setPreviousIsOpen(isOpen);

    if (isOpen) {
      setIsClosing(false);
    }
  }

  const beginClose = useCallback(() => {
    setIsClosing(true);
  }, []);

  const handleAnimationEnd = (event: AnimationEvent<HTMLElement>) => {
    if (event.target !== event.currentTarget) return;

    if (event.animationName === "sepy-bag-slide-out" && isClosing) {
      closeDrawer();
    }
  };

  // Load product details only when cart products or variants change.
  useEffect(() => {
    if (!hasHydrated || !slugKey) {
      return;
    }

    let cancelled = false;

    async function loadProducts() {
      setLoading(true);
      setLoadError(false);

      const uniqueSlugs = slugKey.split("|");

      const cartItemRefs: Array<{
        variantId: string;
        productSlug: string;
      }> = JSON.parse(itemsKey);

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

      cartItemRefs.forEach((item) => {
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
      setLoading(false);
    }

    void loadProducts();

    return () => {
      cancelled = true;
    };
  }, [hasHydrated, slugKey, itemsKey]);

  // Manage focus, keyboard navigation and page scrolling.
  useEffect(() => {
    if (!isOpen) return;

    const previousActiveElement = document.activeElement as HTMLElement | null;

    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        beginClose();
        return;
      }

      if (event.key !== "Tab" || !drawerRef.current) return;

      const focusableElements = drawerRef.current.querySelectorAll<HTMLElement>(
        [
          "button:not([disabled])",
          "input:not([disabled])",
          "select:not([disabled])",
          "textarea:not([disabled])",
          "a[href]",
          '[tabindex]:not([tabindex="-1"])',
        ].join(","),
      );

      if (focusableElements.length === 0) {
        event.preventDefault();
        drawerRef.current.focus();
        return;
      }

      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];

      if (event.shiftKey && document.activeElement === firstElement) {
        event.preventDefault();
        lastElement.focus();
      } else if (!event.shiftKey && document.activeElement === lastElement) {
        event.preventDefault();
        firstElement.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previousActiveElement?.focus();
    };
  }, [isOpen, beginClose]);

  const subtotal = products.reduce((total, entry) => {
    const cartItem = items.find((item) => item.variantId === entry.variant._id);

    return total + entry.variant.price * (cartItem?.quantity ?? 0);
  }, 0);

  const hasUnavailableItems = items.some((item) => {
    const entry = products.find(
      (product) => product.variant._id === item.variantId,
    );

    if (!entry) return true;

    return (
      entry.product.status !== "active" ||
      !entry.variant.isActive ||
      entry.variant.stock < 1 ||
      item.quantity > entry.variant.stock
    );
  });

  const canCheckout =
    hasHydrated &&
    !loading &&
    !loadError &&
    items.length > 0 &&
    products.length === items.length &&
    !hasUnavailableItems;

  const handleCheckout = () => {
    if (!canCheckout) return;

    closeDrawer();
    router.push("/checkout");
  };

  return (
    <>
      {isOpen && (
        <button
          type="button"
          aria-label="Close shopping bag"
          tabIndex={-1}
          onClick={beginClose}
          className={`sepy-bag-motion fixed inset-0 z-100 bg-black/40 ${
            isClosing ? "" : "sepy-drawer-dismiss-cursor"
          } ${
            isClosing
              ? "animate-[sepy-bag-fade-out_320ms_ease-in_forwards]"
              : "animate-[sepy-bag-fade-in_320ms_ease-out]"
          }`}
        />
      )}

      <aside
        ref={drawerRef}
        id="sepy-shopping-bag"
        role="dialog"
        aria-label="Shopping bag"
        aria-modal="true"
        aria-hidden={!isOpen}
        inert={!isOpen}
        tabIndex={-1}
        onAnimationEnd={handleAnimationEnd}
        className={`sepy-bag-motion fixed z-100 flex flex-col bg-white shadow-2xl outline-none ${
          !isOpen
            ? "invisible translate-y-full md:translate-x-full md:translate-y-0"
            : isClosing
              ? "animate-[sepy-bag-slide-out_700ms_cubic-bezier(0.22,1,0.36,1)_forwards]"
              : "animate-[sepy-bag-slide-in_700ms_cubic-bezier(0.22,1,0.36,1)]"
        } inset-x-0 bottom-0 h-dvh w-full md:inset-y-0 md:left-auto md:right-0 md:h-dvh md:max-w-150`}
      >
        {/* Header */}
        <header className="flex shrink-0 items-center justify-between border-b border-border px-5 py-3 sm:px-7">
          <h2 className="text-xl font-semibold text-text-primary">Your Bag</h2>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={beginClose}
            aria-label="Close shopping bag"
            className="flex size-10 cursor-pointer items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text-primary"
          >
            <GrClose size={23} aria-hidden="true" />
          </button>
        </header>

        {/* Scrollable Content */}
        <div className="sepy-scrollbar-hidden min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-5 sm:px-7">
          {!hasHydrated ? (
            <div
              role="status"
              className="flex min-h-40 items-center justify-center text-sm text-text-secondary"
            >
              Loading your bag...
            </div>
          ) : items.length === 0 ? (
            <div className="flex min-h-[65vh] flex-col items-center justify-center px-2 text-center">
              <FaOpencart
                size={80}
                strokeWidth={2.5}
                aria-hidden="true"
                className="text-text-primary"
              />

              <h3 className="mt-7 text-xl font-extrabold text-text-primary">
                Your Bag Is Empty
              </h3>

              <p className="mt-2 text-sm font-bold text-text-secondary">
                There are no products in your bag
              </p>

              <div className="mt-8 grid w-full max-w-3xs gap-3">
                <Link
                  href="/products?department=men"
                  onClick={beginClose}
                  className="flex min-h-13 items-center justify-center border border-text-primary bg-text-primary px-3 text-xs font-bold uppercase tracking-[0.08em] text-white transition-colors hover:bg-accent hover:border-accent"
                >
                  Shop Mens
                </Link>

                <Link
                  href="/products?department=women"
                  onClick={beginClose}
                  className="flex min-h-13 items-center justify-center border border-text-primary bg-text-primary px-3 text-xs font-bold uppercase tracking-[0.08em] text-white transition-colors hover:bg-accent hover:border-accent"
                >
                  Shop Womens
                </Link>
              </div>
            </div>
          ) : loading && products.length === 0 ? (
            <div
              role="status"
              className="flex min-h-40 items-center justify-center text-sm text-text-secondary"
            >
              Loading your bag...
            </div>
          ) : (
            <>
              {loadError && (
                <div
                  role="alert"
                  className="mb-5 border border-border bg-black/3 px-4 py-3 text-xs leading-5 text-text-secondary font-semibold"
                >
                  Some product information could not be loaded. Please try
                  again.
                </div>
              )}

              <div className="divide-y divide-border">
                {items.map((item) => {
                  const entry = products.find(
                    (product) => product.variant._id === item.variantId,
                  );

                  if (!entry) {
                    return (
                      <div
                        key={item.variantId}
                        className="flex items-center justify-between gap-4 py-5"
                      >
                        <div>
                          <p className="text-sm font-semibold text-text-primary">
                            Product unavailable
                          </p>

                          <p className="mt-1 text-xs text-text-secondary font-medium">
                            This item could not be verified.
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

                  const unavailable =
                    product.status !== "active" ||
                    !variant.isActive ||
                    stock < 1;

                  return (
                    <article key={item.variantId} className="flex gap-4 py-5">
                      <Link
                        href={`/products/${encodeURIComponent(product.slug)}`}
                        onClick={beginClose}
                        className="relative aspect-3/4 w-25 shrink-0 overflow-hidden bg-black/3 sm:w-28"
                      >
                        {image && (
                          <Image
                            src={image.url}
                            alt={image.alt || product.name}
                            fill
                            sizes="(max-width: 640px) 100px, 112px"
                            className="object-cover"
                          />
                        )}
                      </Link>

                      <div className="flex min-w-0 flex-1 flex-col">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <Link
                              href={`/products/${encodeURIComponent(product.slug)}`}
                              onClick={beginClose}
                              className="text-sm font-semibold text-text-primary transition-colors hover:text-accent"
                            >
                              {product.name}
                            </Link>

                            <div className="mt-2 space-y-1 text-xs text-text-secondary font-medium">
                              {variant.color && (
                                <p className="capitalize">
                                  Color: {variant.color}
                                </p>
                              )}

                              {variant.size && <p>Size: {variant.size}</p>}
                            </div>
                          </div>

                          <p className="shrink-0 text-sm font-semibold text-text-primary">
                            {formatPrice(variant.price * item.quantity)}
                          </p>
                        </div>

                        {unavailable && (
                          <p className="mt-2 text-xs font-semibold text-red-700">
                            Currently unavailable
                          </p>
                        )}

                        {!unavailable && item.quantity > stock && (
                          <p className="mt-2 text-xs font-medium text-red-700">
                            Only {stock} available. Please update quantity.
                          </p>
                        )}

                        <div className="mt-auto flex items-center justify-between gap-3 pt-4">
                          <div className="flex h-9 items-center border border-border">
                            <button
                              type="button"
                              aria-label={`Decrease ${product.name} quantity`}
                              disabled={unavailable || item.quantity <= 1}
                              onClick={() =>
                                updateQuantity(
                                  item.variantId,
                                  item.quantity - 1,
                                  stock,
                                )
                              }
                              className="flex h-full w-9 items-center justify-center text-black transition-colors hover:bg-black/4 disabled:cursor-not-allowed disabled:opacity-30"
                            >
                              <AiOutlineMinus size={16} />
                            </button>

                            <span className="min-w-8 text-center text-xs font-bold text-black">
                              {item.quantity}
                            </span>

                            <button
                              type="button"
                              aria-label={`Increase ${product.name} quantity`}
                              disabled={unavailable || item.quantity >= stock}
                              onClick={() =>
                                updateQuantity(
                                  item.variantId,
                                  item.quantity + 1,
                                  stock,
                                )
                              }
                              className="flex h-full w-9 items-center justify-center text-black transition-colors hover:bg-black/4 disabled:cursor-not-allowed disabled:opacity-30"
                            >
                              <AiOutlinePlus size={16} />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => removeItem(item.variantId)}
                            aria-label={`Remove ${product.name} from bag`}
                            className="flex cursor-pointer items-center gap-1 text-xs font-semibold text-text-secondary transition-colors hover:text-text-primary"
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
            </>
          )}
        </div>

        {/* Footer */}
        {hasHydrated && items.length > 0 && (
          <footer className="shrink-0 border-t border-border bg-white px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5 sm:px-7">
            <div className="mb-4 flex items-center justify-between gap-4">
              <span className="text-sm font-bold text-text-primary">
                Subtotal
              </span>

              <span className="text-base font-bold text-text-primary">
                {formatPrice(subtotal)}
              </span>
            </div>

            <p className="mb-5 text-[11px] leading-5 text-text-secondary font-bold">
              Delivery charges and applicable discounts will be calculated
              during checkout.
            </p>

            {hasUnavailableItems && (
              <p className="mb-3 text-xs font-semibold leading-5 text-red-700">
                Please remove unavailable items or correct their quantities
                before checkout.
              </p>
            )}

            <button
              type="button"
              disabled={!canCheckout}
              onClick={handleCheckout}
              className="min-h-13 w-full bg-text-primary px-6 text-xs font-bold uppercase tracking-[0.14em] text-white transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:bg-black/30 cursor-pointer"
            >
              Checkout
            </button>
          </footer>
        )}
      </aside>

      <style jsx global>{`
        @keyframes sepy-bag-fade-in {
          from {
            opacity: 0;
          }

          to {
            opacity: 1;
          }
        }

        @keyframes sepy-bag-fade-out {
          from {
            opacity: 1;
          }

          to {
            opacity: 0;
          }
        }

        @keyframes sepy-bag-slide-in {
          from {
            transform: translateY(100%);
          }

          to {
            transform: translateY(0);
          }
        }

        @keyframes sepy-bag-slide-out {
          from {
            transform: translateY(0);
          }

          to {
            transform: translateY(100%);
          }
        }

        @media (min-width: 768px) {
          @keyframes sepy-bag-slide-in {
            from {
              transform: translateX(100%);
            }

            to {
              transform: translateX(0);
            }
          }

          @keyframes sepy-bag-slide-out {
            from {
              transform: translateX(0);
            }

            to {
              transform: translateX(100%);
            }
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .sepy-bag-motion {
            animation-duration: 1ms !important;
            transition-duration: 1ms !important;
          }
        }
      `}</style>
    </>
  );
}
