import { z } from "zod";

const areaCodeSchema = z
  .string()
  .trim()
  .min(1)
  .max(32)
  .regex(/^[A-Za-z0-9_-]+$/)
  .transform((value) => value.toUpperCase());

const quoteItemSchema = z
  .object({
    variantId: z
      .string()
      .trim()
      .regex(/^[a-f\d]{24}$/i, "Invalid variant ID."),

    quantity: z.number().int().safe().min(1).max(100),
  })
  .strict();

const quoteItemsSchema = z
  .array(quoteItemSchema)
  .min(1)
  .max(50)
  .superRefine((items, ctx) => {
    const ids = items.map((item) => item.variantId);

    if (new Set(ids).size !== ids.length) {
      ctx.addIssue({
        code: "custom",
        message: "Duplicate variants are not allowed.",
      });
    }
  });

export const createShippingQuoteSchema = z
  .object({
    body: z
      .object({
        areaCode: areaCodeSchema,
        items: quoteItemsSchema,
      })
      .strict(),

    params: z.object({}).strict(),
    query: z.object({}).strict(),
  })
  .strict();

export type CreateShippingQuoteInput = z.infer<
  typeof createShippingQuoteSchema
>["body"];
