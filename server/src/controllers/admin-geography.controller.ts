import type { Request, Response, NextFunction } from "express";

import {
  getAdminGeography,
  updateGeographyArea,
} from "../services/admin-geography.service.js";

import type {
  AdminGeographyListQuery,
  UpdateGeographyInput,
} from "../schemas/admin-geography.schema.js";

import { sendSuccess } from "../utils/apiResponse.js";

export const getAdminGeographyController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { query } = res.locals.validatedData as {
      query: AdminGeographyListQuery;
    };

    const result = await getAdminGeography(query);

    sendSuccess(res, 200, "Geography records retrieved successfully", result);
  } catch (error) {
    next(error);
  }
};

export const updateGeographyController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { body, params } = res.locals.validatedData as {
      body: UpdateGeographyInput;
      params: { code: string };
    };

    const area = await updateGeographyArea(params.code, body);

    sendSuccess(res, 200, "Geography area updated successfully", area);
  } catch (error) {
    next(error);
  }
};
