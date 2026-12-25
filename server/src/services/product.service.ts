import mongoose from "mongoose";

import { syncProductSearchData } from "./product-search-sync.service.js";
import {
  buildProductSearchStage,
  type ProductSearchTier,
} from "./product-search.service.js";

import { assertValidProductColorGallery } from "../utils/product-color-gallery.js";

import type { PipelineStage } from "mongoose";
import Category from "../models/Category.js";
import Product from "../models/Product.js";
import type {
  ProductListQuery,
  CreateProductInput,
  AdminProductListQuery,
} from "../schemas/product.schema.js";
import AppError from "../utils/AppError.js";
import Variant from "../models/Variant.js";

import { verifyProductImageAssets } from "./cloudinary.service.js";
import { enqueueCloudinaryCleanupBatch } from "./cloudinary-cleanup-queue.service.js";

import Activity from "../models/Activity.js";

export const getActiveProducts = async (query: ProductListQuery) => {
  const {
    page,
    limit,
    search,
    category: categorySlugs,
    department,
    size,
    color,
    activity,
    minPrice,
    maxPrice,
    inStock,
    sort,
  } = query;

  const activeCategories = await Category.find({
    isActive: true,
    ...(categorySlugs?.length ? { slug: { $in: categorySlugs } } : {}),
  })
    .select("_id")
    .lean();

  if (categorySlugs?.length && activeCategories.length === 0) {
    throw new AppError("Category not found", 404);
  }

  const activeCategoryIds = activeCategories.map((category) => category._id);

  // Build conditions for the SAME variant document.
  const variantConditions: Record<string, unknown>[] = [];

  if (size?.length) {
    variantConditions.push({
      $in: ["$$variant.size", size],
    });
  }

  if (color?.length) {
    variantConditions.push({
      $in: ["$$variant.color", color],
    });
  }

  if (minPrice !== undefined) {
    variantConditions.push({
      $gte: ["$$variant.price", minPrice],
    });
  }

  if (maxPrice !== undefined) {
    variantConditions.push({
      $lte: ["$$variant.price", maxPrice],
    });
  }

  const variantCondition =
    variantConditions.length > 0 ? { $and: variantConditions } : true;

  const matchingInStockCount = {
    $size: {
      $filter: {
        input: "$matchingVariants",
        as: "variant",
        cond: {
          $gt: ["$$variant.stock", 0],
        },
      },
    },
  };

  const createSearchStages = (tier: ProductSearchTier): PipelineStage[] => [
    buildProductSearchStage(search!, tier) as unknown as PipelineStage,
    {
      $addFields: {
        searchScore: {
          $meta: "searchScore",
        },
      },
    },
  ];

  // Base pipeline: active products with active variants and categories.
  const basePipeline: PipelineStage[] = [
    {
      $match: {
        status: "active",
        category: { $in: activeCategoryIds },
        ...(department ? { audience: department } : {}),
        ...(activity?.length ? { "details.activity": { $in: activity } } : {}),
      },
    },
    {
      $lookup: {
        from: "variants",
        let: { productId: "$_id" },
        pipeline: [
          {
            $match: {
              $expr: { $eq: ["$product", "$$productId"] },
              isActive: true,
            },
          },
          { $sort: { price: 1, _id: 1 } },
        ],
        as: "variants",
      },
    },
    {
      $match: {
        "variants.0": { $exists: true },
      },
    },
    {
      $lookup: {
        from: "categories",
        localField: "category",
        foreignField: "_id",
        as: "categoryDetails",
      },
    },
    { $unwind: "$categoryDetails" },
    {
      $match: {
        "categoryDetails.isActive": true,
      },
    },
  ];

  // Apply all selected filters to one matching variant array.
  const variantFilterStages: PipelineStage[] = [
    {
      $addFields: {
        matchingVariants: {
          $filter: {
            input: "$variants",
            as: "variant",
            cond: variantCondition,
          },
        },
      },
    },
    {
      $match: {
        "matchingVariants.0": { $exists: true },

        ...(inStock !== undefined
          ? {
              $expr: inStock
                ? { $gt: [matchingInStockCount, 0] }
                : { $eq: [matchingInStockCount, 0] },
            }
          : {}),
      },
    },
  ];

  // Determine product sorting.
  const sortStage: Record<string, 1 | -1> =
    sort === "featured"
      ? {
          isFeatured: -1,
          featuredOrder: 1,
          createdAt: -1,
          _id: 1,
        }
      : sort === "price-asc"
        ? { price: 1, createdAt: -1, _id: 1 }
        : sort === "price-desc"
          ? { price: -1, createdAt: -1, _id: 1 }
          : search && sort === undefined
            ? { searchScore: -1, createdAt: -1, _id: 1 }
            : { createdAt: -1, _id: 1 };

  const skip = (page - 1) * limit;

  // Product listing pipeline.
  const productStages: PipelineStage[] = [
    ...variantFilterStages,
    {
      $addFields: {
        price: {
          $arrayElemAt: ["$matchingVariants.price", 0],
        },

        compareAtPrice: {
          $arrayElemAt: ["$matchingVariants.compareAtPrice", 0],
        },

        inStock: {
          $gt: [
            {
              $size: {
                $filter: {
                  input: "$matchingVariants",
                  as: "variant",
                  cond: {
                    $gt: ["$$variant.stock", 0],
                  },
                },
              },
            },
            0,
          ],
        },

        availableColors: {
          $setUnion: [
            {
              $map: {
                input: {
                  $filter: {
                    input: "$matchingVariants",
                    as: "variant",
                    cond: {
                      $and: [
                        { $gt: ["$$variant.stock", 0] },
                        {
                          $eq: [{ $type: "$$variant.color" }, "string"],
                        },
                        { $ne: ["$$variant.color", ""] },
                      ],
                    },
                  },
                },
                as: "variant",
                in: "$$variant.color",
              },
            },
            [],
          ],
        },
      },
    },
    {
      $sort: sortStage,
    },
    { $skip: skip },
    { $limit: limit },
    {
      $project: {
        name: 1,
        slug: 1,
        description: 1,
        price: 1,
        compareAtPrice: 1,
        inStock: 1,
        category: {
          _id: "$categoryDetails._id",
          name: "$categoryDetails.name",
          slug: "$categoryDetails.slug",
        },
        audience: 1,
        images: 1,
        availableColors: 1,
        isFeatured: 1,
        featuredOrder: 1,
        highlights: 1,
        details: 1,
        seo: 1,
        status: 1,
        createdAt: 1,
      },
    },
  ];

  // Count only products matching the selected filters.
  const countStages: PipelineStage[] = [
    ...variantFilterStages,
    {
      $count: "total",
    },
  ];

  // Generate dynamic filter options from available variants.
  const filterOptionStages: PipelineStage[] = [
    {
      $unwind: "$variants",
    },
    {
      $match: {
        "variants.stock": { $gt: 0 },
      },
    },
    {
      $group: {
        _id: null,

        sizes: {
          $addToSet: {
            $cond: [
              {
                $and: [
                  {
                    $eq: [{ $type: "$variants.size" }, "string"],
                  },
                  { $ne: ["$variants.size", ""] },
                ],
              },
              "$variants.size",
              null,
            ],
          },
        },

        colors: {
          $addToSet: {
            $cond: [
              {
                $and: [
                  {
                    $eq: [{ $type: "$variants.color" }, "string"],
                  },
                  { $ne: ["$variants.color", ""] },
                ],
              },
              "$variants.color",
              null,
            ],
          },
        },

        minPrice: {
          $min: "$variants.price",
        },

        maxPrice: {
          $max: "$variants.price",
        },
      },
    },
    {
      $project: {
        _id: 0,

        sizes: {
          $filter: {
            input: "$sizes",
            as: "value",
            cond: { $ne: ["$$value", null] },
          },
        },

        colors: {
          $filter: {
            input: "$colors",
            as: "value",
            cond: { $ne: ["$$value", null] },
          },
        },

        priceRange: {
          min: "$minPrice",
          max: "$maxPrice",
        },
      },
    },
  ];

  // Execute listing, count and filter options in one aggregation.

  const executeListing = async (searchStages: PipelineStage[]) => {
    const [aggregationResult] = await Product.aggregate([
      ...searchStages,
      ...basePipeline,
      {
        $facet: {
          products: productStages,
          count: countStages,
          filters: filterOptionStages,
        },
      } as unknown as PipelineStage,
    ]);

    return aggregationResult;
  };

  let result = await executeListing(
    search ? createSearchStages("primary") : [],
  );

  let total = result?.count?.[0]?.total ?? 0;

  // Search secondary fields only when primary search has no results.
  if (search && total === 0) {
    result = await executeListing(createSearchStages("secondary"));
    total = result?.count?.[0]?.total ?? 0;
  }

  const products = result?.products ?? [];

  const rawFilters = result?.filters?.[0] ?? {
    sizes: [],
    colors: [],
    priceRange: {
      min: null,
      max: null,
    },
  };

  // Sort clothing sizes in a natural clothing-size order.
  const clothingSizeOrder: Record<string, number> = {
    XXXS: 0,
    XXS: 1,
    XS: 2,
    S: 3,
    M: 4,
    L: 5,
    XL: 6,
    XXL: 7,
    XXXL: 8,
    XXXXL: 9,
  };

  const sizes = [...rawFilters.sizes].sort((a: string, b: string) => {
    const aRank = clothingSizeOrder[a];
    const bRank = clothingSizeOrder[b];

    if (aRank !== undefined || bRank !== undefined) {
      return (aRank ?? 100) - (bRank ?? 100);
    }

    return a.localeCompare(b, undefined, {
      numeric: true,
      sensitivity: "base",
    });
  });

  const colors = [...rawFilters.colors].sort((a: string, b: string) =>
    a.localeCompare(b),
  );

  return {
    products,

    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      hasNextPage: page * limit < total,
      hasPreviousPage: page > 1,
    },

    filters: {
      sizes,
      colors,
      priceRange: rawFilters.priceRange,
    },
  };
};

export const getFeaturedProducts = async () => {
  const products = await Product.aggregate([
    {
      $match: {
        status: "active",
        isFeatured: true,
      },
    },
    {
      $lookup: {
        from: "variants",
        let: { productId: "$_id" },
        pipeline: [
          {
            $match: {
              $expr: { $eq: ["$product", "$$productId"] },
              isActive: true,
            },
          },
          { $sort: { price: 1, _id: 1 } },
        ],
        as: "variants",
      },
    },
    {
      $match: {
        "variants.0": { $exists: true },
      },
    },
    {
      $lookup: {
        from: "categories",
        localField: "category",
        foreignField: "_id",
        as: "categoryDetails",
      },
    },
    { $unwind: "$categoryDetails" },
    {
      $match: {
        "categoryDetails.isActive": true,
      },
    },
    {
      $addFields: {
        price: { $arrayElemAt: ["$variants.price", 0] },
        compareAtPrice: {
          $arrayElemAt: ["$variants.compareAtPrice", 0],
        },
        availableColors: {
          $setUnion: [
            {
              $map: {
                input: {
                  $filter: {
                    input: "$variants",
                    as: "variant",
                    cond: {
                      $and: [
                        { $gt: ["$$variant.stock", 0] },
                        { $eq: [{ $type: "$$variant.color" }, "string"] },
                        { $ne: ["$$variant.color", ""] },
                      ],
                    },
                  },
                },
                as: "variant",
                in: "$$variant.color",
              },
            },
            [],
          ],
        },
      },
    },
    {
      $project: {
        name: 1,
        slug: 1,
        description: 1,
        price: 1,
        compareAtPrice: 1,
        category: {
          _id: "$categoryDetails._id",
          name: "$categoryDetails.name",
          slug: "$categoryDetails.slug",
        },
        audience: 1,
        images: 1,
        availableColors: 1,
        isFeatured: 1,
        featuredOrder: 1,
        highlights: 1,
        details: 1,
        seo: 1,
        createdAt: 1,
      },
    },
    {
      $facet: {
        women: [
          { $match: { audience: "women" } },
          {
            $sort: {
              featuredOrder: 1,
              createdAt: -1,
              _id: 1,
            },
          },
          { $limit: 6 },
        ],
        men: [
          { $match: { audience: "men" } },
          {
            $sort: {
              featuredOrder: 1,
              createdAt: -1,
              _id: 1,
            },
          },
          { $limit: 6 },
        ],
      },
    },
    {
      $project: {
        products: { $concatArrays: ["$women", "$men"] },
      },
    },
    { $unwind: "$products" },
    { $replaceRoot: { newRoot: "$products" } },
    {
      $sort: {
        featuredOrder: 1,
        createdAt: -1,
        _id: 1,
      },
    },
  ]);

  return products;
};

export const getActiveProductBySlug = async (slug: string) => {
  const product = await Product.findOne({
    slug,
    status: "active",
  })
    .populate({
      path: "category",
      select: "name slug",
      match: { isActive: true },
    })
    .lean();

  if (!product || !product.category) {
    throw new AppError("Product not found", 404);
  }

  const variants = await Variant.find({
    product: product._id,
    isActive: true,
  })
    .select("sku size color price compareAtPrice stock isActive")
    .sort({ price: 1, _id: 1 })
    .lean();

  if (variants.length === 0) {
    throw new AppError("Product not found", 404);
  }

  return {
    ...product,
    price: variants[0].price,
    ...(variants[0].compareAtPrice !== undefined
      ? { compareAtPrice: variants[0].compareAtPrice }
      : {}),
    inStock: variants.some((variant) => variant.stock > 0),
    variants,
  };
};

const validateProductActivities = async (
  activitySlugs: string[],
  existingActivitySlugs: string[],
  session: mongoose.ClientSession,
): Promise<void> => {
  if (activitySlugs.length > 10) {
    throw new AppError("A product can have a maximum of 10 activities.", 400);
  }

  if (new Set(activitySlugs).size !== activitySlugs.length) {
    throw new AppError("Product activities must be unique.", 400);
  }

  if (activitySlugs.length === 0) {
    return;
  }

  const activities = await Activity.find({
    slug: { $in: activitySlugs },
  })
    .select("slug isActive")
    .session(session)
    .lean();

  const activityMap = new Map(
    activities.map((activity) => [activity.slug, activity]),
  );

  const existingSlugs = new Set(existingActivitySlugs);

  for (const slug of activitySlugs) {
    const activity = activityMap.get(slug);

    if (!activity) {
      throw new AppError(`Activity "${slug}" does not exist.`, 400);
    }

    // Previously assigned inactive activities may remain.
    // Newly assigned activities must be active.
    if (!existingSlugs.has(slug) && !activity.isActive) {
      throw new AppError(
        `Activity "${slug}" is inactive and cannot be newly assigned.`,
        400,
      );
    }
  }
};

export const createProduct = async (input: CreateProductInput) => {
  await verifyProductImageAssets(input.images);
  const session = await Product.startSession();

  try {
    let createdProductId: mongoose.Types.ObjectId | undefined;

    await session.withTransaction(async () => {
      const category = await Category.findOne({
        _id: input.category,
        isActive: true,
      })
        .select("_id")
        .session(session)
        .lean();

      if (!category) {
        throw new AppError("Active category not found", 404);
      }

      if (input.status === "active") {
        assertValidProductColorGallery(
          input.images,
          input.variants.map((variant) => ({
            color: variant.color,
            isActive: true,
          })),
        );
      }

      await validateProductActivities(
        input.details?.activity ?? [],
        [],
        session,
      );

      const [product] = await Product.create(
        [
          {
            name: input.name,
            slug: input.slug,
            description: input.description,
            category: category._id,
            audience: input.audience,
            images: input.images,
            options: input.options,
            isFeatured: input.isFeatured,
            featuredOrder: input.featuredOrder,
            highlights: input.highlights,
            details: input.details,
            seo: input.seo,
            status: input.status,
          },
        ],
        { session },
      );

      await Variant.insertMany(
        input.variants.map((variant) => ({
          ...variant,
          product: product._id,
          isActive: true,
        })),
        { session },
      );

      await syncProductSearchData(product._id, { session });

      createdProductId = product._id;
    });

    if (!createdProductId) {
      throw new AppError("Product creation failed", 500);
    }

    const product = await Product.findById(createdProductId)
      .populate({
        path: "category",
        select: "name slug",
        match: { isActive: true },
      })
      .lean();

    if (!product || !product.category) {
      throw new AppError("Product could not be retrieved", 500);
    }

    const variants = await Variant.find({
      product: createdProductId,
      isActive: true,
    })
      .select(
        "sku size color price costPrice compareAtPrice weightGrams stock isActive createdAt",
      )
      .sort({ createdAt: 1 })
      .lean();

    return {
      ...product,
      variants,
    };
  } finally {
    await session.endSession();
  }
};

export type UpdateProductInput = {
  name?: string;
  slug?: string;
  description?: string;
  category?: string;
  audience?: "women" | "men" | "unisex";
  images?: {
    url: string;
    alt: string;
    color?: string;
    publicId?: string;
    width?: number;
    height?: number;
  }[];
  options?: {
    colors: string[];
    sizes: string[];
  };
  isFeatured?: boolean;
  featuredOrder?: number;
  highlights?: string[];
  details?: {
    material?: string | null;
    fit?: string | null;
    careInstructions?: string[];
    activity?: string[];
  };
  seo?: {
    title?: string | null;
    description?: string | null;
  };
  status?: "draft" | "active" | "archived";
};

export const updateProduct = async (
  productId: string,
  input: UpdateProductInput,
) => {
  if (input.images !== undefined) {
    await verifyProductImageAssets(input.images);
  }

  const updates: Record<string, unknown> = { ...input };
  const unsets: Record<string, ""> = {};

  if (input.details !== undefined) {
    delete updates.details;

    for (const [key, value] of Object.entries(input.details)) {
      if (value === null) {
        unsets[`details.${key}`] = "";
      } else {
        updates[`details.${key}`] = value;
      }
    }
  }

  if (input.seo !== undefined) {
    delete updates.seo;

    for (const [key, value] of Object.entries(input.seo)) {
      if (value === null) {
        unsets[`seo.${key}`] = "";
      } else {
        updates[`seo.${key}`] = value;
      }
    }
  }

  const session = await Product.startSession();

  try {
    await session.withTransaction(async () => {
      const existingProduct = await Product.findById(productId)
        .select("category images status details.activity")
        .session(session)
        .lean();

      if (!existingProduct) {
        throw new AppError("Product not found", 404);
      }

      if (input.details?.activity !== undefined) {
        await validateProductActivities(
          input.details.activity,
          existingProduct.details?.activity ?? [],
          session,
        );
      }

      const effectiveImages = input.images ?? existingProduct.images;
      const effectiveStatus = input.status ?? existingProduct.status;

      if (effectiveStatus === "active") {
        const existingVariants = await Variant.find({
          product: productId,
        })
          .select("color isActive")
          .session(session);

        assertValidProductColorGallery(effectiveImages, existingVariants);
      }

      if (input.status === "active") {
        const activeVariant = await Variant.exists({
          product: productId,
          isActive: true,
        }).session(session);

        if (!activeVariant) {
          throw new AppError(
            "A product must have at least one active variant before it can be activated",
            400,
          );
        }
      }

      let targetCategoryId = existingProduct.category;
      let targetCategoryIsActive = false;

      if (input.category !== undefined) {
        const category = await Category.findOne({
          _id: input.category,
          isActive: true,
        })
          .select("_id")
          .session(session)
          .lean();

        if (!category) {
          throw new AppError("Active category not found", 404);
        }

        targetCategoryId = category._id;
        targetCategoryIsActive = true;
        updates.category = category._id;
      }

      if (input.status === "active" && !targetCategoryIsActive) {
        const activeCategory = await Category.exists({
          _id: targetCategoryId,
          isActive: true,
        }).session(session);

        if (!activeCategory) {
          throw new AppError(
            "An active category is required before a product can be activated",
            400,
          );
        }
      }

      const updatedProduct = await Product.findByIdAndUpdate(
        productId,
        {
          ...(Object.keys(updates).length > 0 ? { $set: updates } : {}),
          ...(Object.keys(unsets).length > 0 ? { $unset: unsets } : {}),
        },
        {
          new: true,
          runValidators: true,
          session,
        },
      )
        .select("_id")
        .lean();

      if (!updatedProduct) {
        throw new AppError("Product not found", 404);
      }

      // Queue old product images that are no longer retained.
      if (input.images !== undefined) {
        const retainedPublicIds = new Set(
          input.images
            .map((image) => image.publicId)
            .filter(
              (publicId): publicId is string => typeof publicId === "string",
            ),
        );

        const removedPublicIds = [
          ...new Set(
            existingProduct.images
              .map((image) => image.publicId)
              .filter(
                (publicId): publicId is string =>
                  typeof publicId === "string" &&
                  /^sepy\/products\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
                    publicId,
                  ) &&
                  !retainedPublicIds.has(publicId),
              ),
          ),
        ];

        await enqueueCloudinaryCleanupBatch(
          removedPublicIds.map((publicId) => ({
            purpose: "product" as const,
            publicId,
          })),
          session,
        );
      }

      await syncProductSearchData(updatedProduct._id, { session });
    });

    const product = await Product.findById(productId)
      .populate({
        path: "category",
        select: "name slug isActive",
      })
      .lean();

    if (!product) {
      throw new AppError("Product not found", 404);
    }

    if (!product.category) {
      throw new AppError("Product category not found", 404);
    }

    return product;
  } finally {
    await session.endSession();
  }
};

export const getAdminProducts = async (query: AdminProductListQuery) => {
  const { search, page, limit, status, category, inventory, sort } = query;

  const skip = (page - 1) * limit;

  // Escape special regex characters in user input.
  const searchRegex = search
    ? new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i")
    : undefined;

  const sortOptions: Record<
    AdminProductListQuery["sort"],
    Record<string, 1 | -1>
  > = {
    newest: {
      createdAt: -1,
      _id: -1,
    },

    oldest: {
      createdAt: 1,
      _id: 1,
    },

    "name-asc": {
      name: 1,
      _id: 1,
    },

    "name-desc": {
      name: -1,
      _id: -1,
    },

    "recently-updated": {
      updatedAt: -1,
      _id: -1,
    },
  };

  const matchStage: Record<string, unknown> = {};

  if (status) {
    matchStage.status = status;
  }

  if (category) {
    matchStage.category = new mongoose.Types.ObjectId(category);
  }

  const pipeline: PipelineStage[] = [
    {
      $match: matchStage,
    },

    // Include every variant, including inactive variants.
    {
      $lookup: {
        from: "variants",
        let: {
          productId: "$_id",
        },
        pipeline: [
          {
            $match: {
              $expr: {
                $eq: ["$product", "$$productId"],
              },
            },
          },
          {
            $project: {
              _id: 1,
              sku: 1,
              size: 1,
              color: 1,
              price: 1,
              costPrice: 1,
              compareAtPrice: 1,
              weightGrams: 1,
              stock: 1,
              isActive: 1,
            },
          },
          {
            $sort: {
              createdAt: 1,
              _id: 1,
            },
          },
        ],
        as: "variants",
      },
    },
  ];

  // Search product name, slug, and variant SKU.
  if (searchRegex) {
    pipeline.push({
      $match: {
        $or: [
          { name: searchRegex },
          { slug: searchRegex },
          { "variants.sku": searchRegex },
        ],
      },
    });
  }

  pipeline.push(
    {
      $lookup: {
        from: "categories",
        localField: "category",
        foreignField: "_id",
        as: "categoryDetails",
      },
    },
    {
      $unwind: {
        path: "$categoryDetails",
        preserveNullAndEmptyArrays: true,
      },
    },
  );

  // Apply inventory filters only to active products
  // with active categories and matching active variants.
  if (inventory) {
    const stockCondition =
      inventory === "low-stock"
        ? {
            $gte: 1,
            $lte: 5,
          }
        : {
            $eq: 0,
          };

    pipeline.push({
      $match: {
        status: "active",
        "categoryDetails.isActive": true,
        variants: {
          $elemMatch: {
            isActive: true,
            stock: stockCondition,
          },
        },
      },
    });
  }

  pipeline.push({
    $facet: {
      products: [
        {
          $sort: sortOptions[sort],
        },
        {
          $skip: skip,
        },
        {
          $limit: limit,
        },
        {
          $project: {
            name: 1,
            slug: 1,
            description: 1,
            audience: 1,
            images: 1,
            isFeatured: 1,
            featuredOrder: 1,
            highlights: 1,
            details: 1,
            seo: 1,
            status: 1,
            variants: 1,
            createdAt: 1,
            updatedAt: 1,
            category: {
              $cond: [
                {
                  $ifNull: ["$categoryDetails._id", false],
                },
                {
                  _id: "$categoryDetails._id",
                  name: "$categoryDetails.name",
                  slug: "$categoryDetails.slug",
                  isActive: "$categoryDetails.isActive",
                },
                null,
              ],
            },
          },
        },
      ],

      count: [
        {
          $count: "total",
        },
      ],
    },
  });

  const [result] = await Product.aggregate(pipeline);

  const products = result?.products ?? [];
  const total = result?.count?.[0]?.total ?? 0;

  return {
    products,

    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      hasNextPage: page * limit < total,
      hasPreviousPage: page > 1,
    },
  };
};

export const getAdminProductById = async (productId: string) => {
  const product = await Product.findById(productId)
    .select(
      "name slug description category audience images options isFeatured featuredOrder highlights details seo status createdAt updatedAt",
    )
    .populate({
      path: "category",
      select: "name slug isActive",
    })
    .lean();

  if (!product) {
    throw new AppError("Product not found", 404);
  }

  // Include all variants, including inactive variants.
  const variants = await Variant.find({
    product: product._id,
  })
    .select(
      "sku size color price costPrice compareAtPrice weightGrams stock isActive createdAt updatedAt",
    )
    .sort({
      createdAt: 1,
      _id: 1,
    })
    .lean();

  return {
    ...product,
    variants,
  };
};

export const deleteProduct = async (productId: string) => {
  const session = await Product.startSession();

  let imagePublicIds: string[] = [];

  try {
    await session.withTransaction(async () => {
      const product = await Product.findById(productId)
        .select("images")
        .session(session)
        .lean();

      if (!product) {
        throw new AppError("Product not found", 404);
      }

      // Keep only valid SEPY product image public IDs.
      imagePublicIds = [
        ...new Set(
          product.images
            .map((image) => image.publicId)
            .filter(
              (publicId): publicId is string =>
                typeof publicId === "string" &&
                /^sepy\/products\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
                  publicId,
                ),
            ),
        ),
      ];

      // Delete all variants belonging to this product.
      await Variant.deleteMany({ product: product._id }, { session });

      // Delete the product itself.
      const result = await Product.deleteOne({ _id: product._id }, { session });

      if (result.deletedCount !== 1) {
        throw new AppError("Product could not be deleted", 409);
      }

      // Persist cleanup tasks in the same transaction.
      await enqueueCloudinaryCleanupBatch(
        imagePublicIds.map((publicId) => ({
          purpose: "product" as const,
          publicId,
        })),
        session,
      );
    });
  } finally {
    await session.endSession();
  }

  return {
    deleted: true,
    deletedVariants: true,
    cleanupQueued: imagePublicIds.length,
  };
};
