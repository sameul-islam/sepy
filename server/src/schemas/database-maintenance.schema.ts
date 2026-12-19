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
