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

export const deleteImageAssetSchema = z
  .object({
    body: z
      .object({
        purpose: z.enum(["product", "category"]),
        publicId: z
          .string()
          .trim()
          .min(1)
          .max(255)
          .regex(
            /^sepy\/(?:products|categories)\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
            "Invalid Cloudinary public ID",
          ),
      })
      .strict(),
    params: z.object({}).strict(),
    query: z.object({}).strict(),
  })
  .strict()
  .refine(
    ({ body }) =>
      body.publicId.startsWith(
        body.purpose === "product" ? "sepy/products/" : "sepy/categories/",
      ),
    {
      message: "Image does not belong to the specified upload folder",
      path: ["body", "publicId"],
    },
  );

export type DeleteImageAssetInput = z.infer<
  typeof deleteImageAssetSchema
>["body"];
