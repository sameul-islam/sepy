import { MdArrowForward, MdInfoOutline } from "react-icons/md";

import FormField, { SectionTitle } from "./FormField";
import { divisions } from "./checkout-utils";

export default function CheckoutForm() {
  return (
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

                  <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-text-secondary">
                    <span className="rotate-45 text-lg">+</span>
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
                  আপনার অর্ডারটি নিশ্চিত করতে নির্ধারিত অগ্রিম অর্থ প্রদান করতে
                  হবে। অর্ডারটি দ্রুত ও নির্ভুলভাবে প্রসেস করার জন্য আমাদের
                  প্রতিনিধি ফোন ও WhatsApp-এর মাধ্যমে আপনার সঙ্গে যোগাযোগ করবেন
                  এবং অগ্রিম পেমেন্টের পদ্ধতি জানিয়ে দেবেন। অনুগ্রহ করে আমাদের
                  কলটি রিসিভ করে অর্ডারটি নিশ্চিত করুন।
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
  );
}
