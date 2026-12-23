import mongoose from "mongoose";

import ShippingZone from "../models/ShippingZone.js";
import GeographyArea from "../models/GeographyArea.js";
import AppError from "../utils/AppError.js";

import type {
  CreateShippingZoneInput,
  ListShippingZonesQuery,
  UpdateShippingZoneInput,
} from "../schemas/shipping-zone.schema.js";

type CoverageItem = {
  areaCode: string;
  areaType: "upazila" | "city_corporation" | "metro_thana";
};

const validateCoverage = async (coverage: CoverageItem[]) => {
  const codes = coverage.map((item) => item.areaCode);

  const areas = await GeographyArea.find({
    code: { $in: codes },
  })
    .select("code level isActive name.local name.en")
    .lean();

  const areaMap = new Map(areas.map((area) => [area.code, area]));

  for (const item of coverage) {
    const area = areaMap.get(item.areaCode);

    if (!area) {
      throw new AppError(`Geography area not found: ${item.areaCode}`, 400);
    }

    if (!area.isActive) {
      throw new AppError(
        `Inactive geography area cannot be assigned: ${item.areaCode}`,
        409,
      );
    }

    if (area.level !== item.areaType) {
      throw new AppError(
        `Geography type mismatch for area: ${item.areaCode}`,
        400,
      );
    }
  }
};

const handleDuplicateKeyError = (error: unknown): never => {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  ) {
    throw new AppError(
      "A shipping zone with this slug or geographical coverage already exists.",
      409,
    );
  }

  throw error;
};

export const createShippingZone = async (
  input: CreateShippingZoneInput,
  adminId: string,
) => {
  await validateCoverage(input.coverage);

  try {
    const zone = await ShippingZone.create({
      ...input,
      updatedBy: new mongoose.Types.ObjectId(adminId),
    });

    return zone.toObject();
  } catch (error) {
    handleDuplicateKeyError(error);
  }
};

export const getShippingZones = async (query: ListShippingZonesQuery) => {
  const { search, isActive, page, limit, sort } = query;

  const filter: Record<string, unknown> = {};

  if (isActive !== undefined) {
    filter.isActive = isActive;
  }

  if (search) {
    const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escapedSearch, "i");

    filter.$or = [{ name: regex }, { slug: regex }, { description: regex }];
  }

  const sortOptions = {
    "name-asc": { name: 1 as const, _id: 1 as const },
    "name-desc": { name: -1 as const, _id: -1 as const },
    newest: { createdAt: -1 as const, _id: -1 as const },
  };

  const skip = (page - 1) * limit;

  const [zones, total] = await Promise.all([
    ShippingZone.find(filter)
      .sort(sortOptions[sort])
      .skip(skip)
      .limit(limit)
      .lean(),

    ShippingZone.countDocuments(filter),
  ]);

  return {
    zones,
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

export const getShippingZoneById = async (zoneId: string) => {
  const zone = await ShippingZone.findById(zoneId).lean();

  if (!zone) {
    throw new AppError("Shipping zone not found.", 404);
  }

  return zone;
};

export const updateShippingZone = async (
  zoneId: string,
  input: UpdateShippingZoneInput,
  adminId: string,
) => {
  const existingZone = await ShippingZone.findById(zoneId);

  if (!existingZone) {
    throw new AppError("Shipping zone not found.", 404);
  }

  if (input.coverage !== undefined) {
    await validateCoverage(input.coverage);
  } else if (input.isActive === true) {
    await validateCoverage(existingZone.coverage);
  }

  const updates: Record<string, unknown> = {
    updatedBy: new mongoose.Types.ObjectId(adminId),
  };

  if (input.name !== undefined) updates.name = input.name;
  if (input.slug !== undefined) updates.slug = input.slug;
  if (input.description !== undefined) {
    updates.description = input.description;
  }
  if (input.coverage !== undefined) updates.coverage = input.coverage;
  if (input.rate !== undefined) updates.rate = input.rate;
  if (input.isActive !== undefined) updates.isActive = input.isActive;

  try {
    const updatedZone = await ShippingZone.findByIdAndUpdate(
      zoneId,
      { $set: updates },
      {
        new: true,
        runValidators: true,
      },
    ).lean();

    if (!updatedZone) {
      throw new AppError("Shipping zone update failed.", 500);
    }

    return updatedZone;
  } catch (error) {
    handleDuplicateKeyError(error);
  }
};
