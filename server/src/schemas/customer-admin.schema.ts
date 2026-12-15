import { z } from "zod";

const customerIdSchema = z
  .string()
  .regex(/^[a-f\d]{24}$/i, "Customer ID must be a valid MongoDB ObjectId");

// Customer list query validation.
export const adminCustomerListQuerySchema = z
  .object({
    body: z.object({}).strict(),

    params: z.object({}).strict(),

    query: z
      .object({
        search: z.string().trim().min(1).max(80).optional(),

        page: z.coerce
          .number()
          .int()
          .min(1)
          .max(Math.floor(Number.MAX_SAFE_INTEGER / 100))
          .default(1),

        limit: z.coerce.number().int().min(1).max(100).default(12),

        status: z
          .enum(["pending_verification", "active", "suspended"])
          .optional(),

        sort: z
          .enum([
            "newest",
            "oldest",
            "name-asc",
            "name-desc",
            "recently-updated",
          ])
          .default("newest"),
      })
      .strict(),
  })
  .strict();

export type AdminCustomerListQuery = z.infer<
  typeof adminCustomerListQuerySchema
>["query"];

// Customer ID params validation.
export const adminCustomerIdParamsSchema = z
  .object({
    body: z.object({}).strict(),

    params: z
      .object({
        id: customerIdSchema,
      })
      .strict(),

    query: z.object({}).strict(),
  })
  .strict();

// Customer status update validation.
export const adminUpdateCustomerStatusSchema = z
  .object({
    body: z
      .object({
        status: z.enum(["active", "suspended"]),
      })
      .strict(),

    params: z
      .object({
        id: customerIdSchema,
      })
      .strict(),

    query: z.object({}).strict(),
  })
  .strict();

export type AdminUpdateCustomerStatusInput = z.infer<
  typeof adminUpdateCustomerStatusSchema
>["body"];
