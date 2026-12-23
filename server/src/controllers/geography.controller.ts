import type { Request, Response, NextFunction } from "express";

import {
  getDivisions,
  getDistricts,
  getAreas,
} from "../services/geography.service.js";

import type { GeographyParentQuery } from "../schemas/geography.schema.js";

import { sendSuccess } from "../utils/apiResponse.js";

export const getDivisionsController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const divisions = await getDivisions();

    sendSuccess(res, 200, "Divisions retrieved successfully", divisions);
  } catch (error) {
    next(error);
  }
};

export const getDistrictsController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { parentCode } = res.locals.validatedData
      .query as GeographyParentQuery;

    const districts = await getDistricts(parentCode);

    sendSuccess(res, 200, "Districts retrieved successfully", districts);
  } catch (error) {
    next(error);
  }
};

export const getAreasController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { parentCode } = res.locals.validatedData
      .query as GeographyParentQuery;

    const areas = await getAreas(parentCode);

    sendSuccess(res, 200, "Areas retrieved successfully", areas);
  } catch (error) {
    next(error);
  }
};
