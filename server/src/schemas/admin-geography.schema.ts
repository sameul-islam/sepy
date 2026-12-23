import { z } from "zod";

const codeSchema = z
  .string()
  .trim()
  .min(1)
  .max(32)
  .regex(/^[A-Za-z0-9_-]+$/);

const levelSchema = z.enum([
  "division",
  "district",
  "upazila",
  "city_corporation",
  "metro_thana",
]);

export const adminGeographyListSchema = z
  .object({
    body: z.object({}).strict(),
    params: z.object({}).strict(),
    query: z
      .object({
        search: z.string().trim().min(1).max(100).optional(),

        level: levelSchema.optional(),

        parentCode: codeSchema.optional(),

        isActive: z
          .enum(["true", "false"])
          .transform((value) => value === "true")
          .optional(),

        page: z.coerce.number().int().min(1).default(1),

        limit: z.coerce.number().int().min(1).max(100).default(50),

        sort: z
          .enum(["name-asc", "name-desc", "sort-order"])
          .default("sort-order"),
      })
      .strict(),
  })
  .strict();

export const updateGeographySchema = z
  .object({
    body: z
      .object({
        name: z
          .object({
            local: z.string().trim().min(1).max(150).optional(),
            en: z.string().trim().min(1).max(150).optional(),
          })
          .strict()
          .optional(),

        isActive: z.boolean().optional(),

        sortOrder: z.number().int().min(0).max(1_000_000).optional(),
      })
      .strict()
      .refine((value) => Object.keys(value).length > 0, {
        message: "At least one field is required for update.",
      }),

    params: z
      .object({
        code: codeSchema,
      })
      .strict(),

    query: z.object({}).strict(),
  })
  .strict();

export type AdminGeographyListQuery = z.infer<
  typeof adminGeographyListSchema
>["query"];

export type UpdateGeographyInput = z.infer<
  typeof updateGeographySchema
>["body"];
