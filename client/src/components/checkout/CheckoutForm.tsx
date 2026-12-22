"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  MdArrowForward,
  MdInfoOutline,
  MdLocationPin,
  MdOutlineArrowRight,
  MdPayment,
  MdSettingsPhone,
} from "react-icons/md";

import FormField from "./FormField";
import CheckoutSelect from "./CheckoutSelect";

import type { CheckoutOption } from "./CheckoutSelect";

import hierarchy from "@/data/bangladesh/hierarchy.json";
import { RiSecurePaymentLine } from "react-icons/ri";

type LocationItem = {
  id: string;
  name: {
    local: string;
    en: string;
    slug: string;
  };
  district?: LocationItem[];
  upazila?: LocationItem[];
};

const divisions = hierarchy.data as LocationItem[];

function toOptions(items: LocationItem[]): CheckoutOption[] {
  return items.map((item) => ({
    value: item.id,
    label: item.name.en,
    secondaryLabel: item.name.local,
  }));
}

export default function CheckoutForm() {
  const [divisionId, setDivisionId] = useState("");
  const [districtId, setDistrictId] = useState("");
  const [upazilaId, setUpazilaId] = useState("");

  const selectedDivision = divisions.find((item) => item.id === divisionId);

  const districts = selectedDivision?.district ?? [];

  const selectedDistrict = districts.find((item) => item.id === districtId);

  const upazilas = selectedDistrict?.upazila ?? [];

  const divisionOptions = useMemo(() => toOptions(divisions), []);

  const districtOptions = toOptions(districts);

  const upazilaOptions = toOptions(upazilas);

  return (
    <section className="order-2 min-w-0 bg-white px-5 pb-12 pt-8 sm:py-14 lg:order-1 lg:py-16 ">
      <div className="mx-auto w-full max-w-130">
        <header className="mb-11 text-center items-center justify-center">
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
              />

              <FormField
                label=""
                name="phone"
                type="tel"
                placeholder="01XXXXXXXXX"
                autoComplete="tel"
                inputMode="tel"
              />
            </div>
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
                <CheckoutSelect
                  placeholder="Choose division"
                  value={divisionId}
                  options={divisionOptions}
                  onChange={(value) => {
                    setDivisionId(value);
                    setDistrictId("");
                    setUpazilaId("");
                  }}
                />

                <CheckoutSelect
                  placeholder={
                    divisionId ? "Choose district" : "Select division first"
                  }
                  value={districtId}
                  options={districtOptions}
                  disabled={!divisionId}
                  onChange={(value) => {
                    setDistrictId(value);
                    setUpazilaId("");
                  }}
                />
              </div>

              <CheckoutSelect
                placeholder={
                  districtId ? "Choose upazila" : "Select district first"
                }
                value={upazilaId}
                options={upazilaOptions}
                disabled={!districtId}
                onChange={setUpazilaId}
              />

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
