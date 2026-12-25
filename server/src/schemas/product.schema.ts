import { z } from "zod";

import { MAX_PRODUCT_VARIANTS } from "../constants/product-limits.js";

const slugSchema = z
  .string()
  .trim()
  .min(1)
  .max(180)
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "Slug must contain lowercase letters, numbers, and single hyphens",
  );

const activitySlugSchema = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Activity must be a valid slug");

const productOptionsSchema = z
  .object({
    colors: z
      .array(
        z
          .string()
          .trim()
          .min(1)
          .max(60)
          .transform((value) => value.toLowerCase()),
      )
      .max(60)
      .refine((items) => new Set(items).size === items.length, {
        message: "Product colors must be unique",
      }),

    sizes: z
      .array(
        z
          .string()
          .trim()
          .min(1)
          .max(40)
          .transform((value) => value.toUpperCase()),
      )
      .max(40)
      .refine((items) => new Set(items).size === items.length, {
        message: "Product sizes must be unique",
      }),
  })
  .strict()
  .refine(
    (options) =>
      Math.max(1, options.colors.length) * Math.max(1, options.sizes.length) <=
      MAX_PRODUCT_VARIANTS,
    {
      message: `Product options cannot exceed ${MAX_PRODUCT_VARIANTS} possible combinations`,
    },
  );

const variantInputSchema = z
  .object({
    sku: z
      .string()
      .trim()
      .min(1)
      .max(64)
      .transform((value) => value.toUpperCase()),

    size: z
      .string()
      .trim()
      .min(1)
      .max(40)
      .transform((value) => value.toUpperCase())
      .optional(),

    color: z
      .string()
      .trim()
      .min(1)
      .max(60)
      .transform((value) => value.toLowerCase())
      .optional(),

    price: z.number().finite().positive(),

    costPrice: z
      .number()
      .finite()
      .min(0)
      .refine(
        (value) =>
          Number.isSafeInteger(Math.round(value * 100)) &&
          Math.abs(value * 100 - Math.round(value * 100)) < 1e-8,
        {
          message: "Cost price must have at most two decimal places",
        },
      ),

    compareAtPrice: z.number().finite().positive().optional(),

    weightGrams: z
      .number()
      .int()
      .positive()
      .max(Number.MAX_SAFE_INTEGER)
      .optional(),

    stock: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).default(0),
  })
  .strict()
  .refine(
    (data) =>
      data.compareAtPrice === undefined || data.compareAtPrice > data.price,
    {
      message: "Compare-at price must be greater than the selling price",
      path: ["compareAtPrice"],
    },
  );

export const createProductSchema = z
  .object({
    body: z
      .object({
        name: z.string().trim().min(1).max(160),

        slug: slugSchema,

        description: z.string().trim().min(1).max(10000),

        category: z
          .string()
          .regex(/^[a-f\d]{24}$/i, "Category must be a valid MongoDB ObjectId"),

        audience: z.enum(["women", "men", "unisex"]),

        images: z
          .array(
            z
              .object({
                url: z
                  .string()
                  .trim()
                  .url()
                  .refine(
                    (value) => {
                      const protocol = new URL(value).protocol;

                      return protocol === "http:" || protocol === "https:";
                    },
                    {
                      message: "Image URL must use HTTP or HTTPS",
                    },
                  ),
                alt: z.string().trim().min(1).max(200),
                color: z
                  .string()
                  .trim()
                  .min(1)
                  .max(60)
                  .toLowerCase()
                  .optional(),
                publicId: z.string().trim().max(255).optional(),
                width: z
                  .number()
                  .int()
                  .min(1)
                  .max(Number.MAX_SAFE_INTEGER)
                  .optional(),
                height: z
                  .number()
                  .int()
                  .min(1)
                  .max(Number.MAX_SAFE_INTEGER)
                  .optional(),
              })
              .strict(),
          )
          .min(1)
          .max(250),

        options: productOptionsSchema.optional(),

        isFeatured: z.boolean().default(false),

        featuredOrder: z
          .number()
          .int()
          .min(0)
          .max(Number.MAX_SAFE_INTEGER)
          .default(0),

        highlights: z
          .array(z.string().trim().min(1).max(180))
          .max(8)
          .default([]),

        details: z
          .object({
            material: z.string().trim().min(1).max(160).optional(),
            fit: z.string().trim().min(1).max(120).optional(),
            careInstructions: z
              .array(z.string().trim().min(1).max(240))
              .max(12)
              .default([]),
            activity: z
              .array(activitySlugSchema)
              .max(10)
              .refine((items) => new Set(items).size === items.length, {
                message: "Product activities must be unique",
              })
              .default([]),
          })
          .strict()
          .optional(),

        seo: z
          .object({
            title: z.string().trim().min(1).max(70).optional(),
            description: z.string().trim().min(1).max(170).optional(),
          })
          .strict()
          .optional(),

        variants: z.array(variantInputSchema).min(1).max(MAX_PRODUCT_VARIANTS),

        status: z.enum(["draft", "active", "archived"]).default("draft"),
      })
      .strict()

      .refine(
        (data) => {
          const skus = data.variants.map((variant) => variant.sku);
          return new Set(skus).size === skus.length;
        },
        {
          message: "Variant SKUs must be unique within a product",
          path: ["variants"],
        },
      )

      .refine(
        (data) => {
          const combinations = data.variants.map((variant) =>
            JSON.stringify([variant.color ?? "", variant.size ?? ""]),
          );

          return new Set(combinations).size === combinations.length;
        },
        {
          message:
            "Variant color and size combinations must be unique within a product",
          path: ["variants"],
        },
      ),

    params: z.object({}).strict(),

    query: z.object({}).strict(),
  })
  .strict();

export type CreateProductInput = z.infer<typeof createProductSchema>["body"];

const categorySlugFilterSchema = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Category must be a valid slug");

const sizeFilterSchema = z
  .string()
  .trim()
  .min(1)
  .max(40)
  .transform((value) => value.toUpperCase());

const colorFilterSchema = z
  .string()
  .trim()
  .min(1)
  .max(60)
  .transform((value) => value.toLowerCase());

const activityFilterSchema = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Activity must be a valid slug");

function createMultiValueQuerySchema<T extends z.ZodType<string, string>>(
  itemSchema: T,
  maxItems: number,
) {
  return z
    .string()
    .trim()
    .min(1)
    .max(1200)
    .transform((value) => value.split(",").map((item) => item.trim()))
    .pipe(z.array(itemSchema).min(1).max(maxItems))
    .transform((values) => [...new Set(values)]);
}

export const productSearchSuggestionsQuerySchema = z
  .object({
    q: z.string().trim().min(2).max(80),
  })
  .strict();

export type ProductSearchSuggestionsQuery = z.infer<
  typeof productSearchSuggestionsQuerySchema
>;

export const productListQuerySchema = z
  .object({
    search: z.string().trim().min(2).max(80).optional(),

    page: z.coerce
      .number()
      .int()
      .min(1)
      .max(Math.floor(Number.MAX_SAFE_INTEGER / 100))
      .default(1),

    limit: z.coerce.number().int().min(1).max(100).default(12),

    // Multiple category slugs: tops,hoodies
    category: createMultiValueQuerySchema(
      categorySlugFilterSchema,
      10,
    ).optional(),

    // Department intentionally remains single-select.
    department: z.enum(["women", "men"]).optional(),

    // Multiple sizes: S,M,L
    size: createMultiValueQuerySchema(sizeFilterSchema, 20).optional(),

    // Multiple colors: black,sky-blue,chocolate-brown
    color: createMultiValueQuerySchema(colorFilterSchema, 30).optional(),

    // Multiple activities: Training,Running
    activity: createMultiValueQuerySchema(activityFilterSchema, 10).optional(),

    minPrice: z.coerce
      .number()
      .finite()
      .min(0)
      .max(Number.MAX_SAFE_INTEGER)
      .optional(),

    maxPrice: z.coerce
      .number()
      .finite()
      .min(0)
      .max(Number.MAX_SAFE_INTEGER)
      .optional(),

    inStock: z
      .enum(["true", "false"])
      .transform((value) => value === "true")
      .optional(),

    sort: z.enum(["featured", "newest", "price-asc", "price-desc"]).optional(),
  })
  .strict()
  .refine(
    (data) =>
      data.minPrice === undefined ||
      data.maxPrice === undefined ||
      data.minPrice <= data.maxPrice,
    {
      message: "Minimum price cannot be greater than maximum price",
      path: ["maxPrice"],
    },
  );

export type ProductListQuery = z.infer<typeof productListQuerySchema>;

export const productSlugParamsSchema = z
  .object({
    slug: slugSchema,
  })
  .strict();

export const productIdParamsSchema = z
  .object({
    id: z
      .string()
      .regex(/^[a-f\d]{24}$/i, "Product ID must be a valid MongoDB ObjectId"),
  })
  .strict();

export const updateProductSchema = z
  .object({
    body: z
      .object({
        name: z.string().trim().min(1).max(160).optional(),

        slug: slugSchema.optional(),

        description: z.string().trim().min(1).max(10000).optional(),

        category: z
          .string()
          .regex(/^[a-f\d]{24}$/i, "Category must be a valid MongoDB ObjectId")
          .optional(),

        audience: z.enum(["women", "men", "unisex"]).optional(),

        images: z
          .array(
            z
              .object({
                url: z
                  .string()
                  .trim()
                  .url()
                  .refine(
                    (value) => {
                      const protocol = new URL(value).protocol;

                      return protocol === "http:" || protocol === "https:";
                    },
                    {
                      message: "Image URL must use HTTP or HTTPS",
                    },
                  ),
                alt: z.string().trim().min(1).max(200),
                color: z
                  .string()
                  .trim()
                  .min(1)
                  .max(60)
                  .toLowerCase()
                  .optional(),
                publicId: z.string().trim().max(255).optional(),
                width: z
                  .number()
                  .int()
                  .min(1)
                  .max(Number.MAX_SAFE_INTEGER)
                  .optional(),
                height: z
                  .number()
                  .int()
                  .min(1)
                  .max(Number.MAX_SAFE_INTEGER)
                  .optional(),
              })
              .strict(),
          )
          .min(1)
          .max(250)
          .optional(),

        options: productOptionsSchema.optional(),

        isFeatured: z.boolean().optional(),

        featuredOrder: z
          .number()
          .int()
          .min(0)
          .max(Number.MAX_SAFE_INTEGER)
          .optional(),

        highlights: z
          .array(z.string().trim().min(1).max(180))
          .max(8)
          .optional(),

        details: z
          .object({
            material: z.string().trim().max(160).nullable().optional(),
            fit: z.string().trim().max(120).nullable().optional(),
            careInstructions: z
              .array(z.string().trim().min(1).max(240))
              .max(12)
              .optional(),
            activity: z
              .array(activitySlugSchema)
              .max(10)
              .refine((items) => new Set(items).size === items.length, {
                message: "Product activities must be unique",
              })
              .optional(),
          })
          .strict()
          .optional(),

        seo: z
          .object({
            title: z.string().trim().max(70).nullable().optional(),
            description: z.string().trim().max(170).nullable().optional(),
          })
          .strict()
          .optional(),

        status: z.enum(["draft", "active", "archived"]).optional(),
      })
      .strict()
      .refine((data) => Object.keys(data).length > 0, {
        message: "At least one field must be provided for update",
      }),

    params: productIdParamsSchema,

    query: z.object({}).strict(),
  })
  .strict();

export type UpdateProductRequestInput = z.infer<
  typeof updateProductSchema
>["body"];

export const adminProductListQuerySchema = z
  .object({
    search: z.string().trim().min(1).max(80).optional(),

    page: z.coerce
      .number()
      .int()
      .min(1)
      .max(Math.floor(Number.MAX_SAFE_INTEGER / 100))
      .default(1),

    limit: z.coerce.number().int().min(1).max(100).default(12),

    status: z.enum(["draft", "active", "archived"]).optional(),

    inventory: z.enum(["low-stock", "out-of-stock"]).optional(),

    category: z
      .string()
      .regex(/^[a-f\d]{24}$/i, "Category must be a valid MongoDB ObjectId")
      .optional(),

    sort: z
      .enum(["newest", "oldest", "name-asc", "name-desc", "recently-updated"])
      .default("newest"),
  })
  .strict();

export type AdminProductListQuery = z.infer<typeof adminProductListQuerySchema>;
