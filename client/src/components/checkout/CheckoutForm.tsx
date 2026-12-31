"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  MdInfoOutline,
  MdLocationPin,
  MdOutlineArrowRight,
  MdPayment,
  MdSettingsPhone,
} from "react-icons/md";

import FormField from "./FormField";
import CheckoutSelect from "./CheckoutSelect";

import type { CheckoutOption } from "./CheckoutSelect";

import { useCustomerAuth } from "@/context/customer-auth-context";

import {
  createShippingQuote,
  getDivisions,
  getDistricts,
  getDeliveryAreas,
} from "@/lib/api";

import type { GeographyArea, ShippingQuote } from "@/lib/api-types";

import type { CheckoutProduct } from "./checkout-types";

function toOptions(items: GeographyArea[]): CheckoutOption[] {
  return items.map((item) => ({
    value: item.code,
    label: item.name.en,
    secondaryLabel: item.name.local,
  }));
}

type CheckoutFormProps = {
  products: CheckoutProduct[];
  onQuoteChange: (state: {
    quote: ShippingQuote | null;
    loading: boolean;
    error: string;
    areaSelected: boolean;
  }) => void;
};

export default function CheckoutForm({
  products,
  onQuoteChange,
}: CheckoutFormProps) {
  const { customer, status, isAuthenticated } = useCustomerAuth();

  const [fullName, setFullName] = useState("");

  const [divisionId, setDivisionId] = useState("");
  const [districtId, setDistrictId] = useState("");
  const [upazilaId, setUpazilaId] = useState("");

  const [quoteState, setQuoteState] = useState<{
    key: string;
    status: "loading" | "success" | "error";
    data?: ShippingQuote;
    message?: string;
  } | null>(null);

  const [divisions, setDivisions] = useState<GeographyArea[]>([]);
  const [districts, setDistricts] = useState<GeographyArea[]>([]);
  const [upazilas, setUpazilas] = useState<GeographyArea[]>([]);

  const [divisionLoading, setDivisionLoading] = useState(true);
  const [districtLoading, setDistrictLoading] = useState(false);
  const [upazilaLoading, setUpazilaLoading] = useState(false);

  const [divisionError, setDivisionError] = useState("");
  const [districtError, setDistrictError] = useState("");
  const [upazilaError, setUpazilaError] = useState("");

  // Fetch divisions
  useEffect(() => {
    const controller = new AbortController();

    async function loadDivisions() {
      try {
        setDivisionError("");

        const data = await getDivisions(controller.signal);

        setDivisions(data);
      } catch (error) {
        if (controller.signal.aborted) return;

        setDivisionError(
          error instanceof Error ? error.message : "Unable to load divisions.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setDivisionLoading(false);
        }
      }
    }

    void loadDivisions();

    return () => controller.abort();
  }, []);

  // Fetch districts when division changes
  useEffect(() => {
    if (!divisionId) return;

    const controller = new AbortController();

    async function loadDistricts() {
      try {
        setDistrictError("");

        const data = await getDistricts(divisionId, controller.signal);

        setDistricts(data);
      } catch (error) {
        if (controller.signal.aborted) return;

        setDistrictError(
          error instanceof Error ? error.message : "Unable to load districts.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setDistrictLoading(false);
        }
      }
    }

    void loadDistricts();

    return () => controller.abort();
  }, [divisionId]);

  // Fetch upazilas when district changes
  useEffect(() => {
    if (!districtId) return;

    const controller = new AbortController();

    async function loadUpazilas() {
      try {
        setUpazilaError("");

        const data = await getDeliveryAreas(districtId, controller.signal);

        setUpazilas(data.filter((area) => area.level === "upazila"));
      } catch (error) {
        if (controller.signal.aborted) return;

        setUpazilaError(
          error instanceof Error ? error.message : "Unable to load upazilas.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setUpazilaLoading(false);
        }
      }
    }

    void loadUpazilas();

    return () => controller.abort();
  }, [districtId]);

  const divisionOptions = useMemo(() => toOptions(divisions), [divisions]);

  const districtOptions = useMemo(() => toOptions(districts), [districts]);

  const upazilaOptions = useMemo(() => toOptions(upazilas), [upazilas]);

  const quoteItems = useMemo(
    () =>
      products.map((item) => ({
        variantId: item.variant._id,
        quantity: item.quantity,
      })),
    [products],
  );

  const quoteKey = useMemo(
    () =>
      upazilaId
        ? JSON.stringify({
            areaCode: upazilaId,
            items: quoteItems,
          })
        : "",
    [upazilaId, quoteItems],
  );

  useEffect(() => {
    if (!upazilaId || quoteItems.length === 0) {
      return;
    }

    const controller = new AbortController();

    const timeoutId = window.setTimeout(() => {
      setQuoteState({
        key: quoteKey,
        status: "loading",
      });

      void createShippingQuote(
        {
          areaCode: upazilaId,
          items: quoteItems,
        },
        controller.signal,
      )
        .then((data) => {
          if (controller.signal.aborted) return;

          setQuoteState({
            key: quoteKey,
            status: "success",
            data,
          });
        })
        .catch((error) => {
          if (controller.signal.aborted) return;

          setQuoteState({
            key: quoteKey,
            status: "error",
            message:
              error instanceof Error
                ? error.message
                : "Unable to calculate delivery charge.",
          });
        });
    }, 300);

    return () => {
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [upazilaId, quoteItems, quoteKey]);

  const activeQuoteState = quoteState?.key === quoteKey ? quoteState : null;

  const shippingQuote =
    activeQuoteState?.status === "success"
      ? (activeQuoteState.data ?? null)
      : null;

  useEffect(() => {
    onQuoteChange({
      quote: shippingQuote,
      loading: activeQuoteState?.status === "loading",
      error:
        activeQuoteState?.status === "error"
          ? (activeQuoteState.message ?? "Unable to calculate delivery charge.")
          : "",
      areaSelected: Boolean(upazilaId),
    });
  }, [shippingQuote, activeQuoteState, upazilaId, onQuoteChange]);

  return (
    <section className="order-2 min-w-0 bg-white px-5 pb-12 pt-8 lg:order-1 lg:px-10 lg:py-12 ">
      <div className="mx-auto w-full max-w-130 lg:ml-auto lg:mr-0">
        <header className="hidden lg:block mb-11 text-center items-center justify-center">
          <Link
            href="/"
            aria-label="SEPY home"
            className="inline-flex items-center"
          >
            <Image
              src="/images/brand/sepy-symbol.png"
              alt="SEPY"
              width={240}
              height={60}
              priority
              className="h-auto w-35.5 md:w-40"
            />
          </Link>

          <div className="mt-3 flex items-center justify-center gap-0.5 text-xs font-bold">
            <p>Information</p>
            <MdOutlineArrowRight size={18} />
            <p>Address</p>
            <MdOutlineArrowRight size={18} />
            <p>PlaceOrder</p>
          </div>
        </header>

        <form className="space-y-7">
          <section>
            <div className="flex items-center gap-2 pb-3">
              <MdSettingsPhone size={19} />
              <h2 className="text-sm sm:text-[15px] font-bold">
                Contact Information
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-2">
              <FormField
                label=""
                name="fullName"
                placeholder="Enter your full name"
                autoComplete="name"
                value={
                  fullName || (isAuthenticated ? (customer?.name ?? "") : "")
                }
                onChange={setFullName}
                disabled={status === "loading"}
              />

              <FormField
                label=""
                name="phone"
                type="tel"
                placeholder="Phone Number"
                autoComplete="tel"
                inputMode="tel"
                disabled={status === "loading"}
              />
            </div>

            {status === "loading" && (
              <p className="mt-2 text-[10px] font-medium text-[#77776f]">
                Checking your account...
              </p>
            )}

            {isAuthenticated && customer && (
              <div className="mt-3 border border-[#e8e8e2] bg-[#fafaf8] px-3 py-2.5">
                <p className="text-[10px] font-semibold text-[#696960]">
                  Signed in as
                </p>

                <p className="mt-1 text-[12px] font-bold text-[#252520]">
                  {customer.email}
                </p>

                <p className="mt-1 text-[10px] font-medium text-[#77776f]">
                  Your account email will be used for this order.
                </p>
              </div>
            )}
          </section>

          <section>
            <div className="flex items-center gap-2 pb-3">
              <MdLocationPin size={19} />
              <h2 className="text-sm sm:text-[15px] font-bold">
                Delivery Address
              </h2>
            </div>

            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <CheckoutSelect
                    placeholder={
                      divisionLoading
                        ? "Loading divisions..."
                        : "Choose division"
                    }
                    value={divisionId}
                    options={divisionOptions}
                    onChange={(value) => {
                      setDivisionId(value);

                      setDistrictId("");
                      setUpazilaId("");

                      setDistricts([]);
                      setUpazilas([]);

                      setDistrictError("");
                      setUpazilaError("");

                      setDistrictLoading(true);
                      setUpazilaLoading(false);
                    }}
                  />
                  {divisionError && (
                    <p className="mt-1 text-[11px] text-red-600">
                      {divisionError}
                    </p>
                  )}
                </div>

                <div>
                  <CheckoutSelect
                    placeholder={
                      !divisionId
                        ? "Select division first"
                        : districtLoading
                          ? "Loading districts..."
                          : "Choose district"
                    }
                    value={districtId}
                    options={districtOptions}
                    disabled={!divisionId}
                    onChange={(value) => {
                      setDistrictId(value);

                      setUpazilaId("");
                      setUpazilas([]);

                      setUpazilaError("");

                      setUpazilaLoading(true);
                    }}
                  />
                  {districtError && (
                    <p className="mt-1 text-[11px] text-red-600">
                      {districtError}
                    </p>
                  )}
                </div>
              </div>
              <div>
                <CheckoutSelect
                  placeholder={
                    !districtId
                      ? "Select district first"
                      : upazilaLoading
                        ? "Loading upazilas..."
                        : "Choose upazila"
                  }
                  value={upazilaId}
                  options={upazilaOptions}
                  disabled={!districtId}
                  onChange={setUpazilaId}
                />
                {upazilaError && (
                  <p className="mt-1 text-[11px] text-red-600">
                    {upazilaError}
                  </p>
                )}
              </div>

              <label className="block">
                <span className="pb-1.5 block text-[13px] font-bold text-[#3d3d3a]">
                  Street Address
                </span>

                <textarea
                  name="address"
                  required
                  rows={3}
                  placeholder="House, road, village, apartment and other details"
                  className="sepy-checkout-control min-h-28 w-full resize-y border border-[#deded8] bg-white px-4 py-3.5 text-[13px] leading-[1.8] text-[#20201c] font-semibold placeholder:text-[#696963] transition-all duration-200 hover:border-[#999991] focus:border-[#252520] focus:outline-none focus:ring-1 focus:ring-[#252520]"
                />
              </label>

              <label className="block">
                <span className="pb-1.5 block text-[13px] font-bold text-[#3d3d3a]">
                  Delivery Note
                  <span className="ml-1 font-medium text-[#92928a]">
                    (Optional)
                  </span>
                </span>

                <textarea
                  name="deliveryNote"
                  rows={2}
                  placeholder="Any helpful directions for delivery"
                  className="sepy-checkout-control min-h-20.5 w-full resize-y border border-[#deded8] bg-white px-4 py-3.5 text-[13px] leading-[1.8] text-[#20201c] font-semibold placeholder:text-[#696963] transition-all duration-200 hover:border-[#999991] focus:border-[#252520] focus:outline-none focus:ring-1 focus:ring-[#252520]"
                />
              </label>
            </div>
          </section>

          <section className="border border-border-strong bg-[#f8f8f6] p-4 sm:p-5">
            <div className="flex items-start gap-2">
              <MdInfoOutline
                size={18}
                className="mt-0.5 shrink-0 text-[#3c3c38]"
              />

              <div>
                <h2 className="text-[13px] font-bold text-[#292923]">
                  অর্ডার নিশ্চিতকরণ
                </h2>

                <p className="mt-2 text-[11px] leading-[1.9] font-medium text-[#696960]">
                  আপনি Cash on Delivery পদ্ধতিতে অর্ডার করতে পারবেন। অর্ডার
                  গ্রহণের পর আমাদের প্রতিনিধি আপনার সঙ্গে যোগাযোগ করে পণ্যের
                  প্রাপ্যতা, ডেলিভারি চার্জ এবং সর্বমোট পরিমাণ নিশ্চিত করবেন।
                  এখানে কোনো অগ্রিম পেমেন্টের প্রয়োজনীয়তা নির্ধারণ করা হয়নি।
                </p>
              </div>
            </div>
          </section>

          <section>
            <div className="flex items-center gap-2 pb-3">
              <MdPayment size={19} />
              <h2 className="text-sm sm:text-[15px] font-bold">
                Payment Method
              </h2>
            </div>

            <label className="flex min-h-19 cursor-pointer items-center gap-4 border border-[#252520] bg-[#fafaf8] px-4 py-4 transition-colors">
              <input
                type="radio"
                name="paymentMethod"
                value="cod"
                defaultChecked
                className="size-4 shrink-0 accent-[#252520]"
              />

              <span className="min-w-0 flex-1">
                <span className="block text-[12px] font-bold text-[#252520]">
                  Cash on Delivery
                </span>

                <span className="mt-1 block text-[10px] font-semibold leading-[1.7] text-[#77776f]">
                  Pay when your order is delivered.
                </span>
              </span>

              <span className="shrink-0 rounded-full border border-[#deded8] px-2.5 py-1 text-[8px] font-semibold uppercase tracking-[0.12em] text-[#696960]">
                Available
              </span>
            </label>
          </section>

          <div className="border-t border-[#e8e8e2] pt-6">
            <button
              type="button"
              disabled
              className=" min-h-12 w-full items-center justify-center gap-3 bg-[#20201c] px-6 text-[11px] font-semibold uppercase tracking-[0.16em] text-white transition-all duration-300 hover:bg-[#383831] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Place Order
            </button>

            <p className="mt-3 text-center text-[9px] font-medium leading-[1.7] text-[#999990]">
              Order placement will be enabled after the secure order service is
              connected.
            </p>
          </div>
        </form>

        <footer className="mt-12 border-t border-[#eeeeea] pt-5">
          <p className="text-[9px] text-center font-semibold tracking-[0.08em] text-[#999990]">
            © SEPY · A MORE CONSIDERED WAY TO SHOP
          </p>
        </footer>
      </div>
    </section>
  );
}
