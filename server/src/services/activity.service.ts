import mongoose from "mongoose";

import Activity from "../models/Activity.js";
import Product from "../models/Product.js";

import HomepageActivityConfig, {
  MAX_HOMEPAGE_ACTIVITIES,
} from "../models/HomepageActivityConfig.js";

import type {
  CreateActivityInput,
  UpdateActivityInput,
  AdminActivityListQuery,
  HomepageActivityConfigInput,
} from "../schemas/activity.schema.js";

import AppError from "../utils/AppError.js";

import {
  verifyActivityImageAsset,
  type ActivityImageAssetInput,
} from "./cloudinary.service.js";

import {
  enqueueCloudinaryCleanup,
  enqueueCloudinaryCleanupBatch,
} from "./cloudinary-cleanup-queue.service.js";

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

      if (input.image === null) {
        const isHomepageActivity = await HomepageActivityConfig.exists({
          _id: HOMEPAGE_ACTIVITY_CONFIG_ID,
          activities: activityId,
        }).session(session);

        if (isHomepageActivity) {
          throw new AppError(
            "Remove this activity from the homepage before removing its image.",
            409,
          );
        }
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

      if (input.isActive !== undefined) {
        updates.isActive = input.isActive;
      }

      if (input.sortOrder !== undefined) {
        updates.sortOrder = input.sortOrder;
      }

      const unsets: Record<string, ""> = {};

      if (input.image === null) {
        unsets.image = "";
      } else if (input.image !== undefined) {
        updates.image = input.image;
      }

      const updatedActivity = await Activity.findByIdAndUpdate(
        activityId,
        {
          ...(Object.keys(updates).length > 0 ? { $set: updates } : {}),
          ...(Object.keys(unsets).length > 0 ? { $unset: unsets } : {}),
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
        existingImage &&
        (input.image === null ||
          input.image.publicId !== existingImage.publicId) &&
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

// Admin: permanently delete an unused activity.
export const deleteActivity = async (activityId: string) => {
  const session = await mongoose.startSession();

  let cleanupPublicIds: string[] = [];

  try {
    await session.withTransaction(async () => {
      const activity = await Activity.findById(activityId)
        .session(session)
        .lean();

      if (!activity) {
        throw new AppError("Activity not found.", 404);
      }

      // Protect existing product assignments.
      const productReference = await Product.exists({
        "details.activity": activity.slug,
      }).session(session);

      if (productReference) {
        throw new AppError(
          "This activity cannot be deleted because products are using it.",
          409,
        );
      }

      // Protect homepage configuration.
      const homepageReference = await HomepageActivityConfig.exists({
        _id: HOMEPAGE_ACTIVITY_CONFIG_ID,
        activities: activity._id,
      }).session(session);

      if (homepageReference) {
        throw new AppError(
          "Remove this activity from homepage configuration before deleting it.",
          409,
        );
      }

      // Collect only valid Activity Cloudinary assets.
      if (
        activity.image?.publicId &&
        ACTIVITY_IMAGE_PUBLIC_ID_PATTERN.test(activity.image.publicId)
      ) {
        cleanupPublicIds = [activity.image.publicId];
      }

      // Delete the Activity inside the transaction.
      const deletion = await Activity.deleteOne(
        { _id: activity._id },
        { session },
      );

      if (deletion.deletedCount !== 1) {
        throw new AppError("Activity deletion failed.", 500);
      }

      // Queue image cleanup in the same transaction.
      await enqueueCloudinaryCleanupBatch(
        cleanupPublicIds.map((publicId) => ({
          purpose: "activity" as const,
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
    cleanupQueued: cleanupPublicIds.length,
  };
};

// Check whether products still reference an activity name.
export const getActivityUsage = async (activityId: string) => {
  const activity = await Activity.findById(activityId).select("slug").lean();

  if (!activity) {
    throw new AppError("Activity not found.", 404);
  }

  const productCount = await Product.countDocuments({
    "details.activity": activity.slug,
  });

  return {
    activitySlug: activity.slug,
    productCount,
    inUse: productCount > 0,
  };
};

const HOMEPAGE_ACTIVITY_CONFIG_ID = "homepage-activity-config";

// Public: selected, active activities with images only.
export const getHomepageActivities = async () => {
  const config = await HomepageActivityConfig.findById(
    HOMEPAGE_ACTIVITY_CONFIG_ID,
  )
    .select("activities")
    .lean();

  const activityIds = config?.activities ?? [];

  if (activityIds.length === 0) {
    return [];
  }

  const activities = await Activity.find({
    _id: { $in: activityIds },
    isActive: true,
    image: { $exists: true, $ne: null },
  })
    .select("_id name slug image")
    .lean();

  const activityMap = new Map(
    activities.map((activity) => [String(activity._id), activity]),
  );

  return activityIds.flatMap((id) => {
    const activity = activityMap.get(String(id));

    return activity ? [activity] : [];
  });
};

// Admin: retain configured activities even when inactive.
export const getAdminHomepageActivityConfig = async () => {
  const config = await HomepageActivityConfig.findById(
    HOMEPAGE_ACTIVITY_CONFIG_ID,
  )
    .select("activities")
    .lean();

  const activityIds = (config?.activities ?? []).map(String);

  if (activityIds.length === 0) {
    return {
      activityIds: [],
      activities: [],
      maxActivities: MAX_HOMEPAGE_ACTIVITIES,
    };
  }

  const activities = await Activity.find({
    _id: { $in: activityIds },
  })
    .select("_id name slug image isActive sortOrder")
    .lean();

  const activityMap = new Map(
    activities.map((activity) => [String(activity._id), activity]),
  );

  return {
    activityIds,
    activities: activityIds.flatMap((id) => {
      const activity = activityMap.get(id);

      return activity ? [activity] : [];
    }),
    maxActivities: MAX_HOMEPAGE_ACTIVITIES,
  };
};

// Admin: save ordered homepage activity selection.
export const updateHomepageActivities = async (
  input: HomepageActivityConfigInput,
) => {
  const { activityIds } = input;

  if (
    activityIds.length > MAX_HOMEPAGE_ACTIVITIES ||
    new Set(activityIds).size !== activityIds.length
  ) {
    throw new AppError(
      "Homepage can contain a maximum of four unique activities.",
      400,
    );
  }

  const existingConfig = await HomepageActivityConfig.findById(
    HOMEPAGE_ACTIVITY_CONFIG_ID,
  )
    .select("activities")
    .lean();

  const existingIds = new Set((existingConfig?.activities ?? []).map(String));

  if (activityIds.length > 0) {
    const activities = await Activity.find({
      _id: { $in: activityIds },
    })
      .select("_id image isActive")
      .lean();

    if (activities.length !== activityIds.length) {
      throw new AppError("One or more selected activities do not exist.", 400);
    }

    const activityMap = new Map(
      activities.map((activity) => [String(activity._id), activity]),
    );

    for (const id of activityIds) {
      const activity = activityMap.get(id);

      if (!activity) {
        throw new AppError("Selected activity not found.", 400);
      }

      // Previously selected inactive activities may remain selected.
      // Newly selected activities must be active.
      if (!existingIds.has(id) && !activity.isActive) {
        throw new AppError("Newly selected activities must be active.", 400);
      }

      if (!activity.image) {
        throw new AppError("Every homepage activity must have an image.", 400);
      }

      // Verify the stored image against Cloudinary.
      await verifyActivityImageAsset(activity.image as ActivityImageAssetInput);
    }
  }

  const config = await HomepageActivityConfig.findOneAndUpdate(
    { _id: HOMEPAGE_ACTIVITY_CONFIG_ID },
    {
      $set: {
        activities: activityIds.map((id) => new mongoose.Types.ObjectId(id)),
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
    throw new AppError(
      "Homepage activity configuration could not be saved.",
      500,
    );
  }

  return {
    activityIds: config.activities.map(String),
    maxActivities: MAX_HOMEPAGE_ACTIVITIES,
  };
};
