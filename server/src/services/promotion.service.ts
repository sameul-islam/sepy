import mongoose, { Types } from "mongoose";

import Promotion from "../models/Promotion.js";
import Product from "../models/Product.js";
import Category from "../models/Category.js";
import AppError from "../utils/AppError.js";

import type {
  CreatePromotionInput,
  ListPromotionsQuery,
  UpdatePromotionInput,
} from "../schemas/promotion.schema.js";

type PromotionStatus =
  | "draft"
  | "scheduled"
  | "active"
  | "paused"
  | "expired"
  | "archived";

type PromotionReferenceData = {
  conditions?: {
    productIds?: (string | Types.ObjectId)[];
    categoryIds?: (string | Types.ObjectId)[];
  };
  benefits: {
    type: string;
    giftProductId?: string | Types.ObjectId | null;
  }[];
};

type PromotionLifecycleData = {
  status: PromotionStatus;
  startsAt?: Date | null;
  endsAt?: Date | null;
};

const handleDuplicateKeyError = (error: unknown): never => {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  ) {
    throw new AppError("A promotion with this code already exists.", 409);
  }

  throw error;
};

const validateReferences = async (
  data: PromotionReferenceData,
): Promise<void> => {
  const productIds = (data.conditions?.productIds ?? []).map(String);
  const categoryIds = (data.conditions?.categoryIds ?? []).map(String);

  const giftProductIds = data.benefits
    .filter((benefit) => benefit.type === "free_gift")
    .map((benefit) =>
      benefit.giftProductId ? String(benefit.giftProductId) : null,
    )
    .filter((id): id is string => id !== null);

  const allProductIds = [...new Set([...productIds, ...giftProductIds])];
  const uniqueCategoryIds = [...new Set(categoryIds)];

  const [products, categories] = await Promise.all([
    allProductIds.length > 0
      ? Product.find({
          _id: { $in: allProductIds },
          status: "active",
        })
          .select("_id")
          .lean()
      : Promise.resolve([]),

    uniqueCategoryIds.length > 0
      ? Category.find({
          _id: { $in: uniqueCategoryIds },
          isActive: true,
        })
          .select("_id")
          .lean()
      : Promise.resolve([]),
  ]);

  if (products.length !== allProductIds.length) {
    throw new AppError(
      "One or more selected products do not exist or are not active.",
      400,
    );
  }

  if (categories.length !== uniqueCategoryIds.length) {
    throw new AppError(
      "One or more selected categories do not exist or are inactive.",
      400,
    );
  }

  for (const benefit of data.benefits) {
    if (benefit.type === "free_gift" && !benefit.giftProductId) {
      throw new AppError(
        "A free gift benefit must specify a gift product.",
        400,
      );
    }
  }
};

const validateLifecycle = (data: PromotionLifecycleData): void => {
  const now = new Date();
  const startsAt = data.startsAt ?? null;
  const endsAt = data.endsAt ?? null;

  if (startsAt && endsAt && startsAt >= endsAt) {
    throw new AppError("Promotion end date must be after its start date.", 400);
  }

  if (data.status === "scheduled" || data.status === "active") {
    if (!startsAt || !endsAt) {
      throw new AppError(
        "Scheduled and active promotions must have both start and end dates.",
        400,
      );
    }
  }

  if (data.status === "scheduled") {
    if (startsAt && startsAt <= now) {
      throw new AppError(
        "A scheduled promotion must have a future start date.",
        400,
      );
    }

    if (endsAt && endsAt <= now) {
      throw new AppError(
        "A scheduled promotion must have a future end date.",
        400,
      );
    }
  }

  if (data.status === "active") {
    if (!startsAt || startsAt > now) {
      throw new AppError(
        "A promotion cannot be activated before its start date.",
        400,
      );
    }

    if (!endsAt || endsAt <= now) {
      throw new AppError(
        "A promotion cannot be activated after its end date.",
        400,
      );
    }
  }

  if (data.status === "expired") {
    if (!endsAt || endsAt > now) {
      throw new AppError(
        "A promotion can only be marked expired after its end date.",
        400,
      );
    }
  }
};

const validateStatusTransition = (
  currentStatus: PromotionStatus,
  nextStatus: PromotionStatus,
): void => {
  if (currentStatus === nextStatus) return;

  const allowedTransitions: Record<PromotionStatus, PromotionStatus[]> = {
    draft: ["scheduled", "active", "archived"],
    scheduled: ["active", "paused", "archived"],
    active: ["paused", "expired", "archived"],
    paused: ["scheduled", "active", "archived"],
    expired: ["archived"],
    archived: [],
  };

  if (!allowedTransitions[currentStatus].includes(nextStatus)) {
    throw new AppError(
      `Promotion cannot transition from ${currentStatus} to ${nextStatus}.`,
      409,
    );
  }
};

export const createPromotion = async (
  input: CreatePromotionInput,
  adminId: string,
) => {
  if (input.status !== undefined && input.status !== "draft") {
    throw new AppError("New promotions must be created as drafts.", 400);
  }

  await validateReferences(input as PromotionReferenceData);

  const promotionData = {
    ...input,
    status: "draft" as const,
    code: input.code?.trim().toUpperCase() || null,
    createdBy: new Types.ObjectId(adminId),
    updatedBy: new Types.ObjectId(adminId),
  };

  validateLifecycle({
    status: "draft",
    startsAt: promotionData.startsAt,
    endsAt: promotionData.endsAt,
  });

  try {
    const promotion = await Promotion.create(promotionData);

    return promotion.toObject();
  } catch (error) {
    handleDuplicateKeyError(error);
  }
};

export const getPromotions = async (query: ListPromotionsQuery) => {
  const { search, status, audience, page, limit, sort } = query;

  const filter: Record<string, unknown> = {};

  if (status) filter.status = status;

  if (audience) filter.audience = audience;

  if (search) {
    const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    const regex = new RegExp(escapedSearch, "i");

    filter.$or = [{ name: regex }, { code: regex }, { description: regex }];
  }

  const sortOptions = {
    newest: { createdAt: -1 as const, _id: -1 as const },
    oldest: { createdAt: 1 as const, _id: 1 as const },
    "priority-high": { priority: -1 as const, createdAt: -1 as const },
    "priority-low": { priority: 1 as const, createdAt: -1 as const },
  };

  const skip = (page - 1) * limit;

  const [promotions, total] = await Promise.all([
    Promotion.find(filter)
      .sort(sortOptions[sort])
      .skip(skip)
      .limit(limit)
      .lean(),

    Promotion.countDocuments(filter),
  ]);

  return {
    promotions,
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

export const getPromotionById = async (promotionId: string) => {
  const promotion = await Promotion.findById(promotionId).lean();

  if (!promotion) {
    throw new AppError("Promotion not found.", 404);
  }

  return promotion;
};

export const updatePromotion = async (
  promotionId: string,
  input: UpdatePromotionInput,
  adminId: string,
) => {
  const existingPromotion = await Promotion.findById(promotionId);

  if (!existingPromotion) {
    throw new AppError("Promotion not found.", 404);
  }

  const currentStatus = existingPromotion.status as PromotionStatus;
  const nextStatus = input.status ?? currentStatus;

  validateStatusTransition(currentStatus, nextStatus);

  const hasContentChanges = Object.keys(input).some((key) => key !== "status");

  if (currentStatus === "active" && hasContentChanges) {
    throw new AppError(
      "Pause an active promotion before editing its configuration.",
      409,
    );
  }

  const currentData = existingPromotion.toObject();

  const mergedConditions = {
    ...currentData.conditions,
    ...input.conditions,
  };

  const mergedBenefits = input.benefits ?? currentData.benefits;

  await validateReferences({
    conditions: {
      productIds: mergedConditions.productIds,
      categoryIds: mergedConditions.categoryIds,
    },
    benefits: mergedBenefits,
  });

  const mergedStartsAt =
    input.startsAt !== undefined ? input.startsAt : currentData.startsAt;

  const mergedEndsAt =
    input.endsAt !== undefined ? input.endsAt : currentData.endsAt;

  validateLifecycle({
    status: nextStatus,
    startsAt: mergedStartsAt,
    endsAt: mergedEndsAt,
  });

  const updates: Record<string, unknown> = {
    updatedBy: new Types.ObjectId(adminId),
    status: nextStatus,
  };

  if (input.name !== undefined) updates.name = input.name;

  if (input.code !== undefined) {
    updates.code = input.code?.trim().toUpperCase() || null;
  }

  if (input.description !== undefined) {
    updates.description = input.description;
  }

  if (input.startsAt !== undefined) {
    updates.startsAt = input.startsAt;
  }

  if (input.endsAt !== undefined) {
    updates.endsAt = input.endsAt;
  }

  if (input.priority !== undefined) {
    updates.priority = input.priority;
  }

  if (input.audience !== undefined) {
    updates.audience = input.audience;
  }

  if (input.conditions !== undefined) {
    updates.conditions = mergedConditions;
  }

  if (input.benefits !== undefined) {
    updates.benefits = input.benefits;
  }

  if (input.usageLimit !== undefined) {
    updates.usageLimit = {
      ...currentData.usageLimit,
      ...input.usageLimit,
    };
  }

  if (input.stacking !== undefined) {
    updates.stacking = {
      ...currentData.stacking,
      ...input.stacking,
    };
  }

  try {
    const updatedPromotion = await Promotion.findByIdAndUpdate(
      promotionId,
      { $set: updates },
      {
        new: true,
        runValidators: true,
      },
    ).lean();

    if (!updatedPromotion) {
      throw new AppError("Promotion update failed.", 500);
    }

    return updatedPromotion;
  } catch (error) {
    handleDuplicateKeyError(error);
  }
};
