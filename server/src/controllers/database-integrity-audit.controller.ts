import type { Request, Response, NextFunction } from "express";

import { runDatabaseIntegrityAudit } from "../services/database-integrity-audit.service.js";
import { sendSuccess } from "../utils/apiResponse.js";

export const runDatabaseIntegrityAuditController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await runDatabaseIntegrityAudit();

    sendSuccess(
      res,
      200,
      "Database integrity audit completed successfully",
      result,
    );
  } catch (error) {
    next(error);
  }
};
