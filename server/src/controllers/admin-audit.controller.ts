import type { Request, Response, NextFunction } from "express";

import { getAdminAuditLogs } from "../services/admin-audit.service.js";

import type { AdminAuditListQuery } from "../schemas/admin-audit.schema.js";

import { sendSuccess } from "../utils/apiResponse.js";

export const getAdminAuditLogsController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { query } = res.locals.validatedData as {
      query: AdminAuditListQuery;
    };

    const result = await getAdminAuditLogs(query);

    sendSuccess(res, 200, "Admin audit logs retrieved successfully", result);
  } catch (error) {
    next(error);
  }
};
