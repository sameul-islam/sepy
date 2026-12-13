import mongoose from "mongoose";

import Activity from "../models/Activity.js";
import Product from "../models/Product.js";

import type {
  CreateActivityInput,
  UpdateActivityInput,
  AdminActivityListQuery,
} from "../schemas/activity.schema.js";

import AppError from "../utils/AppError.js";

import {
  verifyActivityImageAsset,
  type ActivityImageAssetInput,
} from "./cloudinary.service.js";

import { enqueueCloudinaryCleanup } from "./cloudinary-cleanup-queue.service.js";

const ACTIVITY_IMAGE_PUBLIC_ID_PATTERN =
  /^sepy\/activities\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const normalizeActivityName = (name: string): string => {
  return name.trim().replace(/\s+/g, " ");
};

const generateActivitySlug = (name: string): string => {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
};

const escapeRegex = (value: string): string => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

const isDuplicateKeyError = (error: unknown): boolean => {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
};

const ensureUniqueActivity = async (
  name: string,
  slug: string,
  excludeId?: string,
  session?: mongoose.ClientSession,
): Promise<void> => {
  const duplicate = await Activity.findOne({
    ...(excludeId ? { _id: { $ne: excludeId } } : {}),
    $or: [
      {
        name: {
          $regex: `^${escapeRegex(name)}$`,
          $options: "i",
        },
      },
      { slug },
    ],
  })
    .select("_id")
    .session(session ?? null)
    .lean();

  if (duplicate) {
    throw new AppError(
      "An activity with this name or slug already exists.",
      409,
    );
  }
};

// Public: return active activities only.
export const getActiveActivities = async () => {
  return Activity.find({
    isActive: true,
  })
    .select("_id name slug image sortOrder")
    .sort({
      sortOrder: 1,
      name: 1,
      _id: 1,
    })
    .lean();
};

// Admin: return activities with pagination and filters.
export const getAdminActivities = async (query: AdminActivityListQuery) => {
  const { search, page, limit, isActive, sort } = query;

  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = {};

  if (isActive !== undefined) {
    filter.isActive = isActive;
  }

  if (search) {
    const searchRegex = new RegExp(escapeRegex(search), "i");

    filter.$or = [{ name: searchRegex }, { slug: searchRegex }];
  }

  const sortOptions: Record<
    AdminActivityListQuery["sort"],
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

    "sort-order": {
      sortOrder: 1,
      name: 1,
      _id: 1,
    },

    "recently-updated": {
      updatedAt: -1,
      _id: -1,
    },
  };

  const [activities, total] = await Promise.all([
    Activity.find(filter)
      .select("_id name slug image isActive sortOrder createdAt updatedAt")
      .sort(sortOptions[sort])
      .skip(skip)
      .limit(limit)
      .lean(),

    Activity.countDocuments(filter),
  ]);

  return {
    activities,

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

// Admin: create a new activity.
export const createActivity = async (input: CreateActivityInput) => {
  const normalizedName = normalizeActivityName(input.name);

  const slug = generateActivitySlug(normalizedName);

  if (!slug) {
    throw new AppError("Activity name cannot generate a valid slug.", 400);
  }

  if (input.image) {
    await verifyActivityImageAsset(input.image as ActivityImageAssetInput);
  }

  await ensureUniqueActivity(normalizedName, slug);

  try {
    const activity = await Activity.create({
      name: normalizedName,
      slug,
      ...(input.image ? { image: input.image } : {}),
      isActive: input.isActive,
      sortOrder: input.sortOrder,
    });

    return activity;
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new AppError(
        "An activity with this name or slug already exists.",
        409,
      );
    }

    throw error;
  }
};

// Admin: update activity details.
export const updateActivity = async (
  activityId: string,
  input: UpdateActivityInput,
) => {
  // Verify the replacement image before starting a database transaction.
  if (input.image) {
    await verifyActivityImageAsset(input.image as ActivityImageAssetInput);
  }

  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const existingActivity = await Activity.findById(activityId)
        .session(session)
        .lean();

      if (!existingActivity) {
        throw new AppError("Activity not found.", 404);
      }

      const updates: Record<string, unknown> = {};

      let normalizedName: string | undefined;

      if (input.name !== undefined) {
        normalizedName = normalizeActivityName(input.name);

        if (!normalizedName) {
          throw new AppError("Activity name cannot be empty.", 400);
        }

        await ensureUniqueActivity(
          normalizedName,
          existingActivity.slug,
          activityId,
          session,
        );

        updates.name = normalizedName;
      }

      if (input.image !== undefined) {
        updates.image = input.image;
      }

      if (input.isActive !== undefined) {
        updates.isActive = input.isActive;
      }

      if (input.sortOrder !== undefined) {
        updates.sortOrder = input.sortOrder;
      }

      const updatedActivity = await Activity.findByIdAndUpdate(
        activityId,
        {
          $set: updates,
        },
        {
          new: true,
          runValidators: true,
          session,
        },
      );

      if (!updatedActivity) {
        throw new AppError("Activity not found.", 404);
      }

      // Queue replaced images inside the same transaction.
      const existingImage = existingActivity.image;

      if (
        input.image !== undefined &&
        existingImage !== null &&
        existingImage !== undefined &&
        input.image.publicId !== existingImage.publicId &&
        ACTIVITY_IMAGE_PUBLIC_ID_PATTERN.test(existingImage.publicId)
      ) {
        await enqueueCloudinaryCleanup(
          {
            purpose: "activity",
            publicId: existingImage.publicId,
          },
          session,
        );
      }
    });

    const activity = await Activity.findById(activityId)
      .select("_id name slug image isActive sortOrder createdAt updatedAt")
      .lean();

    if (!activity) {
      throw new AppError("Activity not found.", 404);
    }

    return activity;
  } finally {
    await session.endSession();
  }
};

// Activities are deactivated, not hard-deleted.
// This protects existing product assignments.
export const deactivateActivity = async (activityId: string) => {
  const activity = await Activity.findByIdAndUpdate(
    activityId,
    {
      $set: {
        isActive: false,
      },
    },
    {
      new: true,
      runValidators: true,
    },
  )
    .select("_id name slug image isActive sortOrder")
    .lean();

  if (!activity) {
    throw new AppError("Activity not found.", 404);
  }

  return activity;
};

// Check whether products still reference an activity name.
export const getActivityUsage = async (activitySlug: string) => {
  const productCount = await Product.countDocuments({
    "details.activity": activitySlug,
  });

  return {
    activitySlug,
    productCount,
    inUse: productCount > 0,
  };
};
