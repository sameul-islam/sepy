import type { Request, Response, NextFunction } from "express";

import { cleanupDatabaseOrphans } from "../services/database-orphan-cleanup.service.js";

import type { OrphanCleanupInput } from "../schemas/database-maintenance.schema.js";

import { sendSuccess } from "../utils/apiResponse.js";

export const cleanupDatabaseOrphansController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { body } = res.locals.validatedData as {
      body: OrphanCleanupInput;
    };

    if (body.confirmation !== "DELETE_ORPHAN_RECORDS") {
      return next(new Error("Invalid cleanup confirmation"));
    }

    const adminId = res.locals.adminId as string;

    const result = await cleanupDatabaseOrphans(adminId);

    sendSuccess(
      res,
      200,
      "Database orphan cleanup completed successfully",
      result,
    );
  } catch (error) {
    next(error);
  }
};
