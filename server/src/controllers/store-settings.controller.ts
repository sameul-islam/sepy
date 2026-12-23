import type { Request, Response, NextFunction } from "express";

import {
  getStoreSettings,
  updateStoreSettings,
} from "../services/store-settings.service.js";

import type { UpdateStoreSettingsInput } from "../schemas/store-settings.schema.js";

import { sendSuccess } from "../utils/apiResponse.js";

export const getStoreSettingsController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const settings = await getStoreSettings();

    sendSuccess(res, 200, "Store settings retrieved successfully", settings);
  } catch (error) {
    next(error);
  }
};

export const updateStoreSettingsController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { body } = res.locals.validatedData as {
      body: UpdateStoreSettingsInput;
    };

    const adminId = res.locals.adminId as string;

    const settings = await updateStoreSettings(body, adminId);

    sendSuccess(res, 200, "Store settings updated successfully", settings);
  } catch (error) {
    next(error);
  }
};
