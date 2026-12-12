import mongoose from "mongoose";
import Product from "../models/Product.js";
import type { UpdateCategoryInput } from "../schemas/category.schema.js";

import Category from "../models/Category.js";
import HomepageCategoryConfig from "../models/HomepageCategoryConfig.js";
import type {
  CategoryImagesUpdateInput,
  HomepageCategoriesQuery,
  HomepageCategoryConfigInput,
  CreateCategoryInput,
  AdminCategoryListQuery,
  AdminHomepageCategoriesQuery,
} from "../schemas/category.schema.js";

import AppError from "../utils/AppError.js";

import { enqueueCloudinaryCleanupBatch } from "./cloudinary-cleanup-queue.service.js";

const CATEGORY_ORDER = [
  "tops",
  "bottoms",
  "hoodies",
  "outerwear",
  "accessories",
] as const;

const HOMEPAGE_CONFIG_ID = "homepage-category-config";

export const getActiveCategories = async () => {
  const categories = await Category.find({ isActive: true })
    .select("_id name slug images")
    .lean();

  const order = new Map<string, number>(
    CATEGORY_ORDER.map((slug, index) => [slug, index]),
  );

  categories.sort(
    (a, b) =>
      (order.get(a.slug) ?? Number.MAX_SAFE_INTEGER) -
      (order.get(b.slug) ?? Number.MAX_SAFE_INTEGER),
  );

  return categories;
};

export const getHomepageCategories = async (query: HomepageCategoriesQuery) => {
  const { department } = query;

  const config = await HomepageCategoryConfig.findById(HOMEPAGE_CONFIG_ID)
    .select(department)
    .lean();

  const categoryIds = config?.[department] ?? [];

  if (categoryIds.length === 0) {
    return [];
  }

  const categories = await Category.find({
    _id: { $in: categoryIds },
    isActive: true,
  })
    .select("_id name slug images")
    .lean();

  const categoryMap = new Map(
    categories.map((category) => [String(category._id), category]),
  );

  return categoryIds.flatMap((id) => {
    const category = categoryMap.get(String(id));

    if (!category) {
      return [];
    }

    const image = category.images?.[department] ?? category.images?.default;

    if (!image) {
      return [];
    }

    return [
      {
        _id: category._id,
        name: category.name,
        slug: category.slug,
        image,
      },
    ];
  });
};

export const getAdminHomepageCategoryConfig = async (
  query: AdminHomepageCategoriesQuery,
) => {
  const { department } = query;

  const config = await HomepageCategoryConfig.findById(HOMEPAGE_CONFIG_ID)
    .select(department)
    .lean();

  const categoryIds = (config?.[department] ?? []).map(String);

  if (categoryIds.length === 0) {
    return {
      department,
      categoryIds: [],
      categories: [],
    };
  }

  // Admin must see configured categories even when inactive.
  const categories = await Category.find({
    _id: { $in: categoryIds },
  })
    .select("_id name slug images isActive")
    .lean();

  const categoryMap = new Map(
    categories.map((category) => [String(category._id), category]),
  );

  return {
    department,
    categoryIds,
    categories: categoryIds.flatMap((id) => {
      const category = categoryMap.get(id);
      return category ? [category] : [];
    }),
  };
};

export const updateHomepageCategories = async (
  input: HomepageCategoryConfigInput,
) => {
  const { department, categoryIds } = input;

  if (categoryIds.length > 0) {
    const categories = await Category.find({
      _id: { $in: categoryIds },
      isActive: true,
    })
      .select("_id images")
      .lean();

    if (categories.length !== categoryIds.length) {
      throw new AppError("One or more categories are missing or inactive", 400);
    }

    const categoryMap = new Map(
      categories.map((category) => [String(category._id), category]),
    );

    const categoriesWithoutImages = categoryIds.filter((id) => {
      const category = categoryMap.get(id);

      return !(category?.images?.[department] ?? category?.images?.default);
    });

    if (categoriesWithoutImages.length > 0) {
      throw new AppError(
        "Every featured category must have a department or default image",
        400,
        { categoryIds: categoriesWithoutImages },
      );
    }
  }

  const config = await HomepageCategoryConfig.findOneAndUpdate(
    { _id: HOMEPAGE_CONFIG_ID },
    {
      $set: {
        [department]: categoryIds,
      },
    },
    {
      new: true,
      upsert: true,
      runValidators: true,
      setDefaultsOnInsert: true,
    },
  ).lean();

  if (!config) {
    throw new AppError("Homepage category configuration failed", 500);
  }

  return {
    department,
    categoryIds: config[department].map(String),
  };
};

export const updateCategoryImages = async (
  categoryId: string,
  input: CategoryImagesUpdateInput,
) => {
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const existingCategory = await Category.findById(categoryId)
        .session(session)
        .lean();

      if (!existingCategory) {
        throw new AppError("Category not found", 404);
      }

      const updates: Record<string, string> = {};
      const removals: Record<string, ""> = {};
      const removedPublicIds: string[] = [];

      for (const [key, value] of Object.entries(input.images)) {
        const oldUrl =
          existingCategory.images?.[
            key as keyof typeof existingCategory.images
          ];

        const path = `images.${key}`;

        if (value === null) {
          removals[path] = "";

          if (typeof oldUrl === "string" && oldUrl) {
            const publicId = getCategoryImagePublicId(oldUrl);

            if (publicId) removedPublicIds.push(publicId);
          }
        } else if (value !== undefined) {
          updates[path] = value;

          if (typeof oldUrl === "string" && oldUrl && oldUrl !== value) {
            const publicId = getCategoryImagePublicId(oldUrl);

            if (publicId) removedPublicIds.push(publicId);
          }
        }
      }

      const update: Record<string, unknown> = {};

      if (Object.keys(updates).length > 0) {
        update.$set = updates;
      }

      if (Object.keys(removals).length > 0) {
        update.$unset = removals;
      }

      const category = await Category.findByIdAndUpdate(categoryId, update, {
        new: true,
        runValidators: true,
        session,
      });

      if (!category) {
        throw new AppError("Category not found", 404);
      }

      await enqueueCloudinaryCleanupBatch(
        [...new Set(removedPublicIds)].map((publicId) => ({
          purpose: "category" as const,
          publicId,
        })),
        session,
      );
    });

    const category = await Category.findById(categoryId)
      .select("_id name slug images isActive")
      .lean();

    if (!category) {
      throw new AppError("Category not found", 404);
    }

    return category;
  } finally {
    await session.endSession();
  }
};

export const getAdminCategories = async (query: AdminCategoryListQuery) => {
  const { search, page, limit, isActive, sort } = query;

  const skip = (page - 1) * limit;

  // Escape special regex characters in user input.
  const searchRegex = search
    ? new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i")
    : undefined;

  const sortOptions: Record<
    AdminCategoryListQuery["sort"],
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

  const filter: Record<string, unknown> = {};

  if (isActive !== undefined) {
    filter.isActive = isActive;
  }

  if (searchRegex) {
    filter.name = searchRegex;
  }

  const [categories, total] = await Promise.all([
    Category.find(filter)
      .select("_id name slug images isActive createdAt updatedAt")
      .sort(sortOptions[sort])
      .skip(skip)
      .limit(limit)
      .lean(),

    Category.countDocuments(filter),
  ]);

  return {
    categories,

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

const generateCategorySlug = (name: string): string => {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
};

export const createCategory = async (input: CreateCategoryInput) => {
  const normalizedName = input.name.trim().replace(/\s+/g, " ");
  const slug = generateCategorySlug(normalizedName);

  if (!slug) {
    throw new AppError("Category name cannot generate a valid slug", 400);
  }

  const existingCategory = await Category.findOne({
    $or: [
      {
        name: {
          $regex: `^${normalizedName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
          $options: "i",
        },
      },
      { slug },
    ],
  })
    .select("_id")
    .lean();

  if (existingCategory) {
    throw new AppError("Category with this name or slug already exists", 409);
  }

  const category = await Category.create({
    name: normalizedName,
    slug,
    images: input.images,
    isActive: input.isActive,
  });

  return category;
};

export const updateCategory = async (
  categoryId: string,
  input: UpdateCategoryInput,
) => {
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const existingCategory = await Category.findById(categoryId)
        .session(session)
        .lean();

      if (!existingCategory) {
        throw new AppError("Category not found", 404);
      }

      const updates: Record<string, unknown> = {};
      const removals: Record<string, 1> = {};

      let normalizedName: string | undefined;

      // 1. Update name and generate a new slug.
      if (input.name !== undefined) {
        normalizedName = input.name.trim().replace(/\s+/g, " ");

        const slug = generateCategorySlug(normalizedName);

        if (!slug) {
          throw new AppError("Category name cannot generate a valid slug", 400);
        }

        const escapedName = normalizedName.replace(
          /[.*+?^${}()|[\]\\]/g,
          "\\$&",
        );

        const duplicateCategory = await Category.findOne({
          _id: { $ne: categoryId },
          $or: [
            {
              name: {
                $regex: `^${escapedName}$`,
                $options: "i",
              },
            },
            { slug },
          ],
        })
          .select("_id")
          .session(session)
          .lean();

        if (duplicateCategory) {
          throw new AppError(
            "Category with this name or slug already exists",
            409,
          );
        }

        updates.name = normalizedName;
        updates.slug = slug;
      }

      // 2. Update only the provided image fields.
      if (input.images !== undefined) {
        for (const [key, value] of Object.entries(input.images)) {
          const path = `images.${key}`;

          if (value === null) {
            removals[path] = 1;
          } else if (value !== undefined) {
            updates[path] = value;
          }
        }
      }

      // 3. Update active status only when provided.
      if (input.isActive !== undefined) {
        updates.isActive = input.isActive;
      }

      const update: Record<string, unknown> = {};

      if (Object.keys(updates).length > 0) {
        update.$set = updates;
      }

      if (Object.keys(removals).length > 0) {
        update.$unset = removals;
      }

      // 4. Update the category inside the transaction.
      const updatedCategory = await Category.findByIdAndUpdate(
        categoryId,
        update,
        {
          new: true,
          runValidators: true,
          session,
        },
      );

      if (!updatedCategory) {
        throw new AppError("Category not found", 404);
      }

      // Queue replaced or removed category images.
      if (input.images !== undefined) {
        const removedPublicIds = [
          ...new Set(
            Object.entries(input.images).flatMap(([key, value]) => {
              const oldUrl =
                existingCategory.images?.[
                  key as keyof typeof existingCategory.images
                ];

              if (
                typeof oldUrl !== "string" ||
                !oldUrl ||
                oldUrl === value ||
                (value !== null && value !== undefined)
              ) {
                return [];
              }

              return [getCategoryImagePublicId(oldUrl)].filter(
                (id): id is string => Boolean(id),
              );
            }),
          ),
        ];

        await enqueueCloudinaryCleanupBatch(
          removedPublicIds.map((publicId) => ({
            purpose: "category" as const,
            publicId,
          })),
          session,
        );
      }

      // 5. Synchronize product search metadata if the name changed.
      if (normalizedName !== undefined) {
        await Product.updateMany(
          { category: categoryId },
          {
            $set: {
              "search.categoryName": normalizedName.toLowerCase(),
            },
          },
          {
            runValidators: true,
            session,
          },
        );
      }
    });

    // 6. Return the updated category.
    const category = await Category.findById(categoryId)
      .select("_id name slug images isActive createdAt updatedAt")
      .lean();

    if (!category) {
      throw new AppError("Category not found", 404);
    }

    return category;
  } finally {
    await session.endSession();
  }
};

const getCategoryImagePublicId = (imageUrl: string): string | null => {
  try {
    const url = new URL(imageUrl);

    if (url.protocol !== "https:" || url.hostname !== "res.cloudinary.com") {
      return null;
    }

    const segments = url.pathname.split("/").filter(Boolean);
    const uploadIndex = segments.indexOf("upload");

    if (uploadIndex === -1) {
      return null;
    }

    const assetSegments = segments.slice(uploadIndex + 1);

    while (
      assetSegments.length > 0 &&
      (/^v\d+$/.test(assetSegments[0]) || assetSegments[0].includes(","))
    ) {
      assetSegments.shift();
    }

    const publicId = assetSegments.join("/").replace(/\.[^/.]+$/, "");

    const pattern =
      /^sepy\/categories\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

    return pattern.test(publicId) ? publicId : null;
  } catch {
    return null;
  }
};

export const deleteCategory = async (categoryId: string) => {
  const session = await mongoose.startSession();

  let imageUrls: string[] = [];

  try {
    await session.withTransaction(async () => {
      const category = await Category.findById(categoryId)
        .session(session)
        .lean();

      if (!category) {
        throw new AppError("Category not found", 404);
      }

      const productReference = await Product.exists({
        category: category._id,
      }).session(session);

      if (productReference) {
        throw new AppError(
          "This category cannot be deleted because products are using it.",
          409,
        );
      }

      const homepageReference = await HomepageCategoryConfig.exists({
        $or: [{ women: category._id }, { men: category._id }],
      }).session(session);

      if (homepageReference) {
        throw new AppError(
          "Remove this category from homepage configuration before deleting it.",
          409,
        );
      }

      imageUrls = Object.values(category.images ?? {}).filter(
        (url): url is string => typeof url === "string" && url.length > 0,
      );

      const deletion = await Category.deleteOne(
        { _id: category._id },
        { session },
      );

      if (deletion.deletedCount !== 1) {
        throw new AppError("Category deletion failed", 500);
      }

      const publicIds = [
        ...new Set(
          imageUrls
            .map(getCategoryImagePublicId)
            .filter((id): id is string => Boolean(id)),
        ),
      ];

      await enqueueCloudinaryCleanupBatch(
        publicIds.map((publicId) => ({
          purpose: "category" as const,
          publicId,
        })),
        session,
      );
    });
  } finally {
    await session.endSession();
  }

  const publicIds = [
    ...new Set(
      imageUrls
        .map(getCategoryImagePublicId)
        .filter((id): id is string => Boolean(id)),
    ),
  ];

  return {
    deleted: true,
    cleanupQueued: publicIds.length,
  };
};
