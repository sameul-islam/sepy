import { z } from "zod";

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[a-f\d]{24}$/i, "Invalid order ID.");

const verificationMethodSchema = z.enum(["phone_call", "admin_review"]);

const verificationActionBodySchema = z.discriminatedUnion("outcome", [
  z
    .object({
      outcome: z.literal("verified"),

      method: verificationMethodSchema,

      note: z.string().trim().max(2000).optional(),
    })
    .strict(),

  z
    .object({
      outcome: z.literal("failed"),

      method: verificationMethodSchema,

      failureReason: z.string().trim().min(3).max(500),

      note: z.string().trim().max(2000).optional(),
    })
    .strict(),
]);

export const adminOrderVerificationSchema = z
  .object({
    body: verificationActionBodySchema,

    params: z
      .object({
        orderId: objectIdSchema,
      })
      .strict(),

    query: z.object({}).strict(),
  })
  .strict();

export type AdminOrderVerificationInput = z.infer<
  typeof adminOrderVerificationSchema
>["body"];

export type AdminOrderVerificationParams = z.infer<
  typeof adminOrderVerificationSchema
>["params"];
