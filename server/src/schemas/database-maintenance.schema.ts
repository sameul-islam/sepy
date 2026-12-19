import { z } from "zod";

export const orphanCleanupSchema = z
  .object({
    body: z
      .object({
        confirmation: z.literal("DELETE_ORPHAN_RECORDS"),
      })
      .strict(),

    params: z.object({}).strict(),

    query: z.object({}).strict(),
  })
  .strict();

export type OrphanCleanupInput = z.infer<typeof orphanCleanupSchema>["body"];

export const databaseMaintenanceHistoryQuerySchema = z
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

        action: z.enum(["orphan.cleanup"]).optional(),

        adminId: z
          .string()
          .regex(/^[a-f\d]{24}$/i, "Invalid admin ID")
          .optional(),
      })
      .strict(),
  })
  .strict();

export type DatabaseMaintenanceHistoryQuery = z.infer<
  typeof databaseMaintenanceHistoryQuerySchema
>["query"];
