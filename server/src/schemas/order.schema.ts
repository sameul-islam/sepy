import { z } from "zod";

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[a-f\d]{24}$/i, "Invalid ID.");

const phoneSchema = z
  .string()
  .trim()
  .min(10)
  .max(24)
  .regex(/^[+()\d\s-]+$/, "Invalid phone number.");

const orderItemsSchema = z
  .array(
    z
      .object({
        variantId: objectIdSchema,

        quantity: z.number().int().safe().min(1).max(100),
      })
      .strict(),
  )
  .min(1)
  .max(50)
  .superRefine((items, ctx) => {
    const variantIds = items.map((item) => item.variantId);

    if (new Set(variantIds).size !== variantIds.length) {
      ctx.addIssue({
        code: "custom",
        message: "Duplicate product variants are not allowed.",
      });
    }
  });

const customerSchema = z
  .object({
    name: z.string().trim().min(2).max(100),

    phone: phoneSchema,

    email: z
      .string()
      .trim()
      .email()
      .max(254)
      .transform((value) => value.toLowerCase())
      .optional(),
  })
  .strict();

const shippingAddressSchema = z
  .object({
    divisionId: z.string().trim().min(1).max(80),

    districtId: z.string().trim().min(1).max(80),

    upazilaId: z.string().trim().min(1).max(80),

    streetAddress: z.string().trim().min(5).max(500),

    deliveryNote: z.string().trim().max(500).optional(),
  })
  .strict();

export const createOrderSchema = z
  .object({
    body: z
      .object({
        idempotencyKey: z.string().uuid(),

        customer: customerSchema,

        shippingAddress: shippingAddressSchema,

        items: orderItemsSchema,

        paymentMethod: z.literal("cod"),

        promotionCode: z
          .string()
          .trim()
          .min(1)
          .max(60)
          .transform((value) => value.toUpperCase())
          .optional(),
      })
      .strict(),

    params: z.object({}).strict(),

    query: z.object({}).strict(),
  })
  .strict();

export type CreateOrderInput = z.infer<typeof createOrderSchema>["body"];
