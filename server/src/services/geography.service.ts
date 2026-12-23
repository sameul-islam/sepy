import GeographyArea from "../models/GeographyArea.js";
import AppError from "../utils/AppError.js";

const selectFields = "code level parentCode name.local name.en slug sortOrder";

export const getDivisions = async () => {
  return GeographyArea.find({
    level: "division",
    isActive: true,
  })
    .select(selectFields)
    .sort({ sortOrder: 1, "name.en": 1 })
    .lean();
};

export const getDistricts = async (parentCode: string) => {
  const normalizedCode = parentCode.trim().toUpperCase();

  const parent = await GeographyArea.findOne({
    code: normalizedCode,
    level: "division",
    isActive: true,
  })
    .select("_id")
    .lean();

  if (!parent) {
    throw new AppError(
      "The selected division was not found or is inactive.",
      404,
    );
  }

  return GeographyArea.find({
    parentCode: normalizedCode,
    level: "district",
    isActive: true,
  })
    .select(selectFields)
    .sort({ sortOrder: 1, "name.en": 1 })
    .lean();
};

export const getAreas = async (parentCode: string) => {
  const normalizedCode = parentCode.trim().toUpperCase();

  const parent = await GeographyArea.findOne({
    code: normalizedCode,
    isActive: true,
  })
    .select("_id")
    .lean();

  if (!parent) {
    throw new AppError(
      "The selected parent area was not found or is inactive.",
      404,
    );
  }

  return GeographyArea.find({
    parentCode: normalizedCode,
    isActive: true,
  })
    .select(selectFields)
    .sort({ sortOrder: 1, "name.en": 1 })
    .lean();
};
