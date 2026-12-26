import { z } from "zod";

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[a-f\d]{24}$/i, "Invalid order ID.");

const orderStatusSchema = z.enum([
  "placed",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
  "returned",
]);

const verificationStatusSchema = z.enum(["pending", "verified", "failed"]);

const paymentStatusSchema = z.enum([
  "pending",
  "paid",
  "failed",
  "partially_refunded",
  "refunded",
]);

const paginationSchema = z
  .object({
    page: z.coerce
      .number()
      .int()
      .min(1)
      .max(Math.floor(Number.MAX_SAFE_INTEGER / 100))
      .default(1),

    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

export const adminOrderListSchema = z
  .object({
    body: z.object({}).strict(),

    params: z.object({}).strict(),

    query: paginationSchema
      .extend({
        search: z.string().trim().min(1).max(100).optional(),

        status: orderStatusSchema.optional(),

        verificationStatus: verificationStatusSchema.optional(),

        paymentStatus: paymentStatusSchema.optional(),

        sort: z.enum(["newest", "oldest"]).default("newest"),
      })
      .strict(),
  })
  .strict();

export const adminOrderDetailsSchema = z
  .object({
    body: z.object({}).strict(),

    params: z
      .object({
        orderId: objectIdSchema,
      })
      .strict(),

    query: z.object({}).strict(),
  })
  .strict();

export type AdminOrderListQuery = z.infer<typeof adminOrderListSchema>["query"];

export type AdminOrderDetailsParams = z.infer<
  typeof adminOrderDetailsSchema
>["params"];
