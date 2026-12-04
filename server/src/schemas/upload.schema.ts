import { z } from "zod";

export const createUploadSignatureSchema = z
  .object({
    body: z.object({}).strict().default({}),
    params: z.object({}).strict(),
    query: z.object({}).strict(),
  })
  .strict();