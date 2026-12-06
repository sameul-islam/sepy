import type { Request, Response, NextFunction } from "express";
import { getAdminDashboardSummary } from "../services/admin-dashboard.service.js";
import { sendSuccess } from "../utils/apiResponse.js";

export const getAdminDashboardController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await getAdminDashboardSummary();

    sendSuccess(
      res,
      200,
      "Admin dashboard summary retrieved successfully",
      result,
    );
  } catch (error) {
    next(error);
  }
};
