import { z } from "zod";

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[a-f\d]{24}$/i, "Invalid MongoDB ObjectId.");

const amountSchema = z.number().int().safe().min(0).max(100_000_000);

const positiveAmountSchema = z.number().int().safe().min(1).max(100_000_000);

const percentageSchema = z.number().min(0.01).max(100);

const dateSchema = z
  .string()
  .datetime({ offset: true })
  .transform((value) => new Date(value));

const promotionConditionSchema = z
  .object({
    minimumOrderAmount: amountSchema.nullable().optional(),

    maximumOrderAmount: amountSchema.nullable().optional(),

    firstSuccessfulOrderOnly: z.boolean().optional(),

    registeredCustomerOnly: z.boolean().optional(),

    productIds: z
      .array(objectIdSchema)
      .max(500)
      .refine((items) => new Set(items).size === items.length, {
        message: "Duplicate product IDs are not allowed.",
      })
      .optional(),

    categoryIds: z
      .array(objectIdSchema)
      .max(200)
      .refine((items) => new Set(items).size === items.length, {
        message: "Duplicate category IDs are not allowed.",
      })
      .optional(),
  })
  .strict()
  .superRefine((conditions, ctx) => {
    const minimum = conditions.minimumOrderAmount;
    const maximum = conditions.maximumOrderAmount;

    if (
      minimum !== undefined &&
      minimum !== null &&
      maximum !== undefined &&
      maximum !== null &&
      minimum > maximum
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["maximumOrderAmount"],
        message:
          "Maximum order amount must be greater than or equal to minimum order amount.",
      });
    }
  });

const percentageBenefitSchema = z
  .object({
    type: z.literal("percentage_discount"),
    value: percentageSchema,
    maximumDiscount: positiveAmountSchema.nullable().optional(),
  })
  .strict();

const fixedBenefitSchema = z
  .object({
    type: z.literal("fixed_discount"),
    value: positiveAmountSchema,
  })
  .strict();

const freeShippingBenefitSchema = z
  .object({
    type: z.literal("free_shipping"),
  })
  .strict();

const buyXGetYBenefitSchema = z
  .object({
    type: z.literal("buy_x_get_y"),
    buyQuantity: z.number().int().safe().min(1).max(100),
    getQuantity: z.number().int().safe().min(1).max(100),
  })
  .strict();

const freeGiftBenefitSchema = z
  .object({
    type: z.literal("free_gift"),
    giftProductId: objectIdSchema,
  })
  .strict();

const promotionBenefitSchema = z.discriminatedUnion("type", [
  percentageBenefitSchema,
  fixedBenefitSchema,
  freeShippingBenefitSchema,
  buyXGetYBenefitSchema,
  freeGiftBenefitSchema,
]);

const benefitsSchema = z
  .array(promotionBenefitSchema)
  .min(1, "At least one benefit is required.")
  .max(10, "A promotion cannot contain more than 10 benefits.");

const audienceSchema = z
  .array(z.enum(["guest", "registered"]))
  .min(1, "At least one audience must be selected.")
  .refine((items) => new Set(items).size === items.length, {
    message: "Duplicate audience values are not allowed.",
  });

const usageLimitSchema = z
  .object({
    total: z.number().int().safe().min(1).nullable().optional(),

    perCustomer: z.number().int().safe().min(1).nullable().optional(),
  })
  .strict();

const stackingSchema = z
  .object({
    allowed: z.boolean().optional(),

    group: z.string().trim().min(1).max(80).nullable().optional(),
  })
  .strict();

const promotionFieldsObjectSchema = z
  .object({
    name: z.string().trim().min(2).max(160),

    code: z
      .string()
      .trim()
      .min(2)
      .max(60)
      .regex(/^[A-Za-z0-9_-]+$/, {
        message:
          "Promotion code can contain letters, numbers, underscores and hyphens only.",
      })
      .transform((value) => value.toUpperCase())
      .nullable()
      .optional(),

    description: z.string().trim().max(1000).optional(),

    status: z
      .enum(["draft", "scheduled", "active", "paused", "expired", "archived"])
      .optional(),

    startsAt: dateSchema.nullable().optional(),

    endsAt: dateSchema.nullable().optional(),

    priority: z.number().int().safe().min(0).max(1_000_000).optional(),

    audience: audienceSchema.optional(),

    conditions: promotionConditionSchema.optional(),

    benefits: benefitsSchema,

    usageLimit: usageLimitSchema.optional(),

    stacking: stackingSchema.optional(),
  })
  .strict();

const validatePromotionDates = (
  promotion: {
    startsAt?: Date | null;
    endsAt?: Date | null;
  },
  ctx: z.RefinementCtx,
) => {
  const { startsAt, endsAt } = promotion;

  if (
    startsAt instanceof Date &&
    endsAt instanceof Date &&
    startsAt >= endsAt
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["endsAt"],
      message: "Promotion end date must be after its start date.",
    });
  }
};

const promotionFieldsSchema = promotionFieldsObjectSchema.superRefine(
  validatePromotionDates,
);

export const createPromotionSchema = z
  .object({
    body: promotionFieldsSchema,
    params: z.object({}).strict(),
    query: z.object({}).strict(),
  })
  .strict();

export const updatePromotionSchema = z
  .object({
    body: promotionFieldsObjectSchema
      .partial()
      .superRefine(validatePromotionDates)
      .refine((value) => Object.keys(value).length > 0, {
        message: "At least one field is required for update.",
      }),

    params: z
      .object({
        promotionId: objectIdSchema,
      })
      .strict(),

    query: z.object({}).strict(),
  })
  .strict();

export const getPromotionSchema = z
  .object({
    body: z.object({}).strict(),

    params: z
      .object({
        promotionId: objectIdSchema,
      })
      .strict(),

    query: z.object({}).strict(),
  })
  .strict();

export const listPromotionsSchema = z
  .object({
    body: z.object({}).strict(),
    params: z.object({}).strict(),

    query: z
      .object({
        search: z.string().trim().min(1).max(100).optional(),

        status: z
          .enum([
            "draft",
            "scheduled",
            "active",
            "paused",
            "expired",
            "archived",
          ])
          .optional(),

        audience: z.enum(["guest", "registered"]).optional(),

        page: z.coerce.number().int().min(1).default(1),

        limit: z.coerce.number().int().min(1).max(100).default(20),

        sort: z
          .enum(["newest", "oldest", "priority-high", "priority-low"])
          .default("newest"),
      })
      .strict(),
  })
  .strict();

export type CreatePromotionInput = z.infer<
  typeof createPromotionSchema
>["body"];

export type UpdatePromotionInput = z.infer<
  typeof updatePromotionSchema
>["body"];

export type GetPromotionParams = z.infer<typeof getPromotionSchema>["params"];

export type ListPromotionsQuery = z.infer<typeof listPromotionsSchema>["query"];
