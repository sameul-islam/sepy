import { z } from "zod";

export const requestCustomerEmailChangeSchema = z
  .object({
    body: z
      .object({
        email: z
          .string()
          .trim()
          .email("Please provide a valid email address")
          .max(254, "Email must not exceed 254 characters")
          .transform((value) => value.toLowerCase()),

        currentPassword: z
          .string()
          .min(1, "Current password must not be empty")
          .max(72, "Current password must not exceed 72 characters")
          .refine(
            (value) => Buffer.byteLength(value, "utf8") <= 72,
            "Current password must not exceed 72 bytes",
          )
          .optional(),
      })
      .strict(),

    params: z.object({}).strict(),
    query: z.object({}).strict(),
  })
  .strict();

export type RequestCustomerEmailChangeInput = z.infer<
  typeof requestCustomerEmailChangeSchema
>["body"];

export const verifyCustomerEmailChangeSchema = z
  .object({
    body: z
      .object({
        token: z
          .string()
          .length(43, "Invalid email change token")
          .regex(/^[A-Za-z0-9_-]+$/, "Invalid email change token"),
      })
      .strict(),

    params: z.object({}).strict(),
    query: z.object({}).strict(),
  })
  .strict();

export type VerifyCustomerEmailChangeInput = z.infer<
  typeof verifyCustomerEmailChangeSchema
>["body"];
