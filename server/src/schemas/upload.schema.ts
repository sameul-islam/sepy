import { z } from "zod";

export const createUploadSignatureSchema = z
  .object({
    body: z
      .object({
        purpose: z.enum(["product", "category"]).default("product"),
      })
      .strict()
      .default({ purpose: "product" }),
    params: z.object({}).strict(),
    query: z.object({}).strict(),
  })
  .strict();

export type CreateUploadSignatureInput = z.infer<
  typeof createUploadSignatureSchema
>["body"];
