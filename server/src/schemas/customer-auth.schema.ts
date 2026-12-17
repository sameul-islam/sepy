import { z } from "zod";

export const customerRegisterSchema = z
  .object({
    body: z
      .object({
        name: z
          .string()
          .trim()
          .min(1, "Name is required")
          .max(100, "Name must not exceed 100 characters"),

        email: z
          .string()
          .trim()
          .email("Please provide a valid email address")
          .max(254, "Email must not exceed 254 characters")
          .transform((value) => value.toLowerCase()),

        password: z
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

export type CustomerRegisterInput = z.infer<
  typeof customerRegisterSchema
>["body"];

export const customerVerifyEmailSchema = z
  .object({
    body: z
      .object({
        token: z
          .string()
          .length(43, "Invalid verification token")
          .regex(/^[A-Za-z0-9_-]+$/, "Invalid verification token"),
      })
      .strict(),

    params: z.object({}).strict(),
    query: z.object({}).strict(),
  })
  .strict();

export type CustomerVerifyEmailInput = z.infer<
  typeof customerVerifyEmailSchema
>["body"];

export const customerResendVerificationSchema = z
  .object({
    body: z
      .object({
        email: z
          .string()
          .trim()
          .email("Please provide a valid email address")
          .max(254, "Email must not exceed 254 characters")
          .transform((value) => value.toLowerCase()),
      })
      .strict(),

    params: z.object({}).strict(),
    query: z.object({}).strict(),
  })
  .strict();

export type CustomerResendVerificationInput = z.infer<
  typeof customerResendVerificationSchema
>["body"];

export const customerLoginSchema = z
  .object({
    body: z
      .object({
        email: z
          .string()
          .trim()
          .email("Please provide a valid email address")
          .max(254, "Email must not exceed 254 characters")
          .transform((value) => value.toLowerCase()),

        password: z
          .string()
          .min(1, "Password is required")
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

export type CustomerLoginInput = z.infer<typeof customerLoginSchema>["body"];

export const customerForgotPasswordSchema = z
  .object({
    body: z
      .object({
        email: z
          .string()
          .trim()
          .email("Please provide a valid email address")
          .max(254, "Email must not exceed 254 characters")
          .transform((value) => value.toLowerCase()),
      })
      .strict(),

    params: z.object({}).strict(),
    query: z.object({}).strict(),
  })
  .strict();

export type CustomerForgotPasswordInput = z.infer<
  typeof customerForgotPasswordSchema
>["body"];

export const customerResetPasswordSchema = z
  .object({
    body: z
      .object({
        token: z
          .string()
          .length(43, "Invalid password reset token")
          .regex(/^[A-Za-z0-9_-]+$/, "Invalid password reset token"),

        password: z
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

export type CustomerResetPasswordInput = z.infer<
  typeof customerResetPasswordSchema
>["body"];
