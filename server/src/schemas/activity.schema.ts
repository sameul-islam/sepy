import { z } from "zod";

const objectIdSchema = z
  .string()
  .regex(/^[a-f\d]{24}$/i, "Activity ID must be a valid MongoDB ObjectId");

const activityImageSchema = z
  .object({
    url: z.string().trim().url().max(2048),

    alt: z.string().trim().min(1).max(200),

    publicId: z
      .string()
      .trim()
      .regex(
        /^sepy\/activities\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
        "Invalid activity image public ID",
      ),

    width: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),

    height: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
  })
  .strict();

export const createActivitySchema = z
  .object({
    body: z
      .object({
        name: z.string().trim().min(1).max(100),

        image: activityImageSchema.optional(),

        isActive: z.boolean().default(true),

        sortOrder: z
          .number()
          .int()
          .min(0)
          .max(Number.MAX_SAFE_INTEGER)
          .default(0),
      })
      .strict(),

    params: z.object({}).strict(),

    query: z.object({}).strict(),
  })
  .strict();

export type CreateActivityInput = z.infer<typeof createActivitySchema>["body"];

export const updateActivitySchema = z
  .object({
    body: z
      .object({
        name: z.string().trim().min(1).max(100).optional(),

        image: activityImageSchema.nullable().optional(),

        isActive: z.boolean().optional(),

        sortOrder: z
          .number()
          .int()
          .min(0)
          .max(Number.MAX_SAFE_INTEGER)
          .optional(),
      })
      .strict()
      .refine((data) => Object.keys(data).length > 0, {
        message: "At least one field must be provided for update",
      }),

    params: z
      .object({
        id: objectIdSchema,
      })
      .strict(),

    query: z.object({}).strict(),
  })
  .strict();

export type UpdateActivityInput = z.infer<typeof updateActivitySchema>["body"];

export const activityIdSchema = z
  .object({
    body: z.object({}).strict().default({}),

    params: z
      .object({
        id: objectIdSchema,
      })
      .strict(),

    query: z.object({}).strict(),
  })
  .strict();

export const publicActivityListSchema = z
  .object({
    body: z.object({}).strict().default({}),

    params: z.object({}).strict(),

    query: z.object({}).strict(),
  })
  .strict();

export const adminActivityListSchema = z
  .object({
    body: z.object({}).strict().default({}),

    params: z.object({}).strict(),

    query: z
      .object({
        search: z.string().trim().min(1).max(80).optional(),

        page: z.coerce
          .number()
          .int()
          .min(1)
          .max(Math.floor(Number.MAX_SAFE_INTEGER / 100))
          .default(1),

        limit: z.coerce.number().int().min(1).max(100).default(12),

        isActive: z
          .enum(["true", "false"])
          .transform((value) => value === "true")
          .optional(),

        sort: z
          .enum([
            "newest",
            "oldest",
            "name-asc",
            "name-desc",
            "sort-order",
            "recently-updated",
          ])
          .default("sort-order"),
      })
      .strict(),
  })
  .strict();

export type AdminActivityListQuery = z.infer<
  typeof adminActivityListSchema
>["query"];

export const homepageActivityConfigSchema = z
  .object({
    body: z
      .object({
        activityIds: z
          .array(objectIdSchema)
          .max(4, "A maximum of four homepage activities is allowed")
          .refine((ids) => new Set(ids).size === ids.length, {
            message: "Duplicate activity IDs are not allowed",
          }),
      })
      .strict(),

    params: z.object({}).strict(),
    query: z.object({}).strict(),
  })
  .strict();

export type HomepageActivityConfigInput = z.infer<
  typeof homepageActivityConfigSchema
>["body"];

export const homepageActivitiesQuerySchema = z
  .object({
    body: z.object({}).strict().default({}),
    params: z.object({}).strict(),
    query: z.object({}).strict(),
  })
  .strict();

export const adminHomepageActivitiesQuerySchema = homepageActivitiesQuerySchema;
