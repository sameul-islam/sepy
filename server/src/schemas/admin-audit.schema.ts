import { z } from "zod";

export const adminAuditListQuerySchema = z
  .object({
    body: z.object({}).strict(),

    params: z.object({}).strict(),

    query: z
      .object({
        page: z.coerce
          .number()
          .int()
          .min(1)
          .max(Math.floor(Number.MAX_SAFE_INTEGER / 100))
          .default(1),

        limit: z.coerce.number().int().min(1).max(100).default(20),

        action: z
          .enum([
            "customer.status_changed",
            "customer.deleted",
            "order.verified",
            "order.cancelled",
            "order.expired",
          ])
          .optional(),

        adminId: z
          .string()
          .regex(/^[a-f\d]{24}$/i, "Invalid admin ID")
          .optional(),

        targetId: z
          .string()
          .regex(/^[a-f\d]{24}$/i, "Invalid target ID")
          .optional(),
      })
      .strict(),
  })
  .strict();

export type AdminAuditListQuery = z.infer<
  typeof adminAuditListQuerySchema
>["query"];
