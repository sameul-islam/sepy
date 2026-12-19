import type { Request, Response, NextFunction } from "express";

import { getDatabaseMaintenanceHistory } from "../services/database-maintenance-history.service.js";

import type { DatabaseMaintenanceHistoryQuery } from "../schemas/database-maintenance.schema.js";

import { sendSuccess } from "../utils/apiResponse.js";

export const getDatabaseMaintenanceHistoryController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { query } = res.locals.validatedData as {
      query: DatabaseMaintenanceHistoryQuery;
    };

    const result = await getDatabaseMaintenanceHistory(query);

    sendSuccess(
      res,
      200,
      "Database maintenance history retrieved successfully",
      result,
    );
  } catch (error) {
    next(error);
  }
};
