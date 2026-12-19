import type { Request, Response, NextFunction } from "express";

import { previewDatabaseOrphans } from "../services/database-orphan-preview.service.js";

import { sendSuccess } from "../utils/apiResponse.js";

export const previewDatabaseOrphansController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await previewDatabaseOrphans();

    sendSuccess(
      res,
      200,
      "Database orphan preview completed successfully",
      result,
    );
  } catch (error) {
    next(error);
  }
};
