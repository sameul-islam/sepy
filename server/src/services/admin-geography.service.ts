import GeographyArea from "../models/GeographyArea.js";
import AppError from "../utils/AppError.js";

import type {
  AdminGeographyListQuery,
  UpdateGeographyInput,
} from "../schemas/admin-geography.schema.js";

import ShippingZone from "../models/ShippingZone.js";

export const getAdminGeography = async (query: AdminGeographyListQuery) => {
  const { search, level, parentCode, isActive, page, limit, sort } = query;

  const filter: Record<string, unknown> = {};

  if (level) filter.level = level;

  if (parentCode) {
    filter.parentCode = parentCode.trim().toUpperCase();
  }

  if (isActive !== undefined) {
    filter.isActive = isActive;
  }

  if (search) {
    const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    const searchRegex = new RegExp(escapedSearch, "i");

    filter.$or = [
      { code: searchRegex },
      { "name.en": searchRegex },
      { "name.local": searchRegex },
      { slug: searchRegex },
    ];
  }

  const sortOptions = {
    "name-asc": {
      "name.en": 1 as const,
      _id: 1 as const,
    },

    "name-desc": {
      "name.en": -1 as const,
      _id: -1 as const,
    },

    "sort-order": {
      sortOrder: 1 as const,
      "name.en": 1 as const,
      _id: 1 as const,
    },
  };

  const skip = (page - 1) * limit;

  const [areas, total] = await Promise.all([
    GeographyArea.find(filter)
      .select(
        "code level parentCode name.local name.en slug isActive sortOrder source createdAt updatedAt",
      )
      .sort(sortOptions[sort])
      .skip(skip)
      .limit(limit)
      .lean(),

    GeographyArea.countDocuments(filter),
  ]);

  return {
    areas,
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

export const updateGeographyArea = async (
  code: string,
  input: UpdateGeographyInput,
) => {
  const normalizedCode = code.trim().toUpperCase();

  const existingArea = await GeographyArea.findOne({
    code: normalizedCode,
  }).lean();

  if (!existingArea) {
    throw new AppError("Geography area not found.", 404);
  }

  // Prevent activation under an inactive or missing parent.
  if (input.isActive === true && existingArea.parentCode) {
    const parent = await GeographyArea.findOne({
      code: existingArea.parentCode,
      isActive: true,
    })
      .select("_id")
      .lean();

    if (!parent) {
      throw new AppError("Activate the parent geography area first.", 409);
    }
  }

  // Prevent deactivating a parent while active children remain.
  if (input.isActive === false) {
    const activeChild = await GeographyArea.exists({
      parentCode: normalizedCode,
      isActive: true,
    });

    if (activeChild) {
      throw new AppError(
        "Deactivate the child areas before deactivating this area.",
        409,
      );
    }
  }

  // Prevent deactivating an area assigned to a shipping zone.
  if (input.isActive === false) {
    const assignedZone = await ShippingZone.exists({
      "coverage.areaCode": normalizedCode,
    });

    if (assignedZone) {
      throw new AppError(
        "This geography area is assigned to a shipping zone. Remove it from the shipping zone before deactivating it.",
        409,
      );
    }
  }

  const updates: Record<string, unknown> = {};

  if (input.name?.local !== undefined) {
    updates["name.local"] = input.name.local;
  }

  if (input.name?.en !== undefined) {
    updates["name.en"] = input.name.en;
  }

  if (input.isActive !== undefined) {
    updates.isActive = input.isActive;
  }

  if (input.sortOrder !== undefined) {
    updates.sortOrder = input.sortOrder;
  }

  const updatedArea = await GeographyArea.findOneAndUpdate(
    { code: normalizedCode },
    { $set: updates },
    {
      new: true,
      runValidators: true,
    },
  )
    .select(
      "code level parentCode name.local name.en slug isActive sortOrder source createdAt updatedAt",
    )
    .lean();

  if (!updatedArea) {
    throw new AppError("Geography update failed.", 500);
  }

  return updatedArea;
};
