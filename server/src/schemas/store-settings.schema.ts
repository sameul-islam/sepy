import { z } from "zod";

const nonNegativeAmount = z.number().finite().min(0);

const deliverySchema = z
  .object({
    enabled: z.boolean(),
    freeShippingEnabled: z.boolean(),
    freeShippingMinimumOrder: nonNegativeAmount.nullable(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.freeShippingEnabled && value.freeShippingMinimumOrder === null) {
      ctx.addIssue({
        code: "custom",
        path: ["freeShippingMinimumOrder"],
        message: "A minimum order amount is required for free shipping.",
      });
    }
  });

const welcomeOfferSchema = z
  .object({
    enabled: z.boolean(),
    discountType: z.enum(["percentage", "fixed"]),
    discountValue: nonNegativeAmount,
    maximumDiscount: nonNegativeAmount.nullable(),
    minimumOrderAmount: nonNegativeAmount,
    startsAt: z.string().datetime().nullable(),
    endsAt: z.string().datetime().nullable(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.enabled && value.discountValue <= 0) {
      ctx.addIssue({
        code: "custom",
        path: ["discountValue"],
        message: "An enabled offer must have a positive discount value.",
      });
    }

    if (value.discountType === "percentage" && value.discountValue > 100) {
      ctx.addIssue({
        code: "custom",
        path: ["discountValue"],
        message: "Percentage discount cannot exceed 100.",
      });
    }

    if (
      value.enabled &&
      value.discountType === "percentage" &&
      value.maximumDiscount === null
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["maximumDiscount"],
        message: "A maximum discount cap is required.",
      });
    }

    if (
      value.startsAt &&
      value.endsAt &&
      new Date(value.endsAt).getTime() <= new Date(value.startsAt).getTime()
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["endsAt"],
        message: "End date must be after start date.",
      });
    }
  });

export const updateStoreSettingsSchema = z
  .object({
    body: z
      .object({
        delivery: deliverySchema,
        welcomeOffer: welcomeOfferSchema,
      })
      .strict(),

    params: z.object({}).strict(),
    query: z.object({}).strict(),
  })
  .strict();

export type UpdateStoreSettingsInput = z.infer<
  typeof updateStoreSettingsSchema
>["body"];
