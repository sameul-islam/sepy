import { z } from "zod";

export const changeCustomerPasswordSchema = z
  .object({
    body: z
      .object({
        currentPassword: z
          .string()
          .min(1, "Current password is required")
          .max(72, "Current password must not exceed 72 characters")
          .refine(
            (value) => Buffer.byteLength(value, "utf8") <= 72,
            "Current password must not exceed 72 bytes",
          ),

        newPassword: z
          .string()
          .min(8, "New password must be at least 8 characters")
          .max(72, "New password must not exceed 72 characters")
          .refine(
            (value) => Buffer.byteLength(value, "utf8") <= 72,
            "New password must not exceed 72 bytes",
          ),
      })
      .strict(),

    params: z.object({}).strict(),
    query: z.object({}).strict(),
  })
  .strict();

export type ChangeCustomerPasswordInput = z.infer<
  typeof changeCustomerPasswordSchema
>["body"];

export const createCustomerPasswordSchema = z
  .object({
    body: z
      .object({
        newPassword: z
          .string()
          .min(8, "Password must be at least 8 characters")
          .max(72, "Password must not exceed 72 characters")
          .refine(
            (value) => Buffer.byteLength(value, "utf8") <= 72,
            "Password must not exceed 72 bytes",
          ),
      })
      .strict(),

    params: z.object({}).strict(),
    query: z.object({}).strict(),
  })
  .strict();

export type CreateCustomerPasswordInput = z.infer<
  typeof createCustomerPasswordSchema
>["body"];
