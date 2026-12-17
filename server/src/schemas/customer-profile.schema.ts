import { z } from "zod";

export const updateCustomerProfileSchema = z
  .object({
    body: z
      .object({
        name: z
          .string()
          .trim()
          .min(1, "Name is required")
          .max(100, "Name must not exceed 100 characters"),
      })
      .strict(),

    params: z.object({}).strict(),
    query: z.object({}).strict(),
  })
  .strict();

export type UpdateCustomerProfileInput = z.infer<
  typeof updateCustomerProfileSchema
>["body"];