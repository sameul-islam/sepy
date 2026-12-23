import { z } from "zod";

const slugSchema = z
  .string()
  .trim()
  .min(2)
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message: "Slug must contain lowercase letters, numbers and hyphens only.",
  });

const areaTypeSchema = z.enum(["upazila", "city_corporation", "metro_thana"]);

const coverageItemSchema = z
  .object({
    areaCode: z
      .string()
      .trim()
      .min(1)
      .max(32)
      .regex(/^[A-Za-z0-9_-]+$/)
      .transform((value) => value.toUpperCase()),

    areaType: areaTypeSchema,
  })
  .strict();

const coverageSchema = z
  .array(coverageItemSchema)
  .min(1, "At least one geographical area is required.")
  .max(600, "A zone cannot contain more than 600 areas.")
  .superRefine((items, ctx) => {
    const codes = items.map((item) => item.areaCode);

    if (new Set(codes).size !== codes.length) {
      ctx.addIssue({
        code: "custom",
        message: "Duplicate geographical areas are not allowed.",
      });
    }
  });

const positiveWeight = z.number().int().safe().min(1).max(100_000_000);

const nonNegativeAmount = z.number().int().safe().min(0).max(100_000_000);

const rateSchema = z
  .object({
    baseWeightGrams: positiveWeight,
    additionalWeightStepGrams: positiveWeight,

    customerBaseCharge: nonNegativeAmount,
    customerAdditionalWeightCharge: nonNegativeAmount,

    courierBaseCost: nonNegativeAmount,
    courierAdditionalWeightCost: nonNegativeAmount,
  })
  .strict();

const zoneFieldsSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    slug: slugSchema,
    description: z.string().trim().max(500).default(""),
    coverage: coverageSchema,
    rate: rateSchema,
    isActive: z.boolean().default(false),
  })
  .strict();

export const createShippingZoneSchema = z
  .object({
    body: zoneFieldsSchema,
    params: z.object({}).strict(),
    query: z.object({}).strict(),
  })
  .strict();

export const updateShippingZoneSchema = z
  .object({
    body: zoneFieldsSchema
      .partial()
      .strict()
      .refine((value) => Object.keys(value).length > 0, {
        message: "At least one field is required for update.",
      }),

    params: z
      .object({
        zoneId: z
          .string()
          .trim()
          .regex(/^[a-f\d]{24}$/i),
      })
      .strict(),

    query: z.object({}).strict(),
  })
  .strict();

export const listShippingZonesSchema = z
  .object({
    body: z.object({}).strict(),
    params: z.object({}).strict(),

    query: z
      .object({
        search: z.string().trim().min(1).max(100).optional(),

        isActive: z
          .enum(["true", "false"])
          .transform((value) => value === "true")
          .optional(),

        page: z.coerce.number().int().min(1).default(1),

        limit: z.coerce.number().int().min(1).max(100).default(20),

        sort: z.enum(["name-asc", "name-desc", "newest"]).default("name-asc"),
      })
      .strict(),
  })
  .strict();

export type CreateShippingZoneInput = z.infer<
  typeof createShippingZoneSchema
>["body"];

export type UpdateShippingZoneInput = z.infer<
  typeof updateShippingZoneSchema
>["body"];

export type ListShippingZonesQuery = z.infer<
  typeof listShippingZonesSchema
>["query"];
