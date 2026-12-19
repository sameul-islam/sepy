import AdminAuditLog from "../models/AdminAuditLog.js";

import type { AdminAuditListQuery } from "../schemas/admin-audit.schema.js";

export const getAdminAuditLogs = async (query: AdminAuditListQuery) => {
  const { page, limit, action, adminId, targetId } = query;

  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = {};

  if (action) {
    filter.action = action;
  }

  if (adminId) {
    filter.adminId = adminId;
  }

  if (targetId) {
    filter.targetId = targetId;
  }

  const [logs, total] = await Promise.all([
    AdminAuditLog.find(filter)
      .select("_id adminId action targetType targetId details createdAt")
      .populate({
        path: "adminId",
        select: "email",
      })
      .sort({
        createdAt: -1,
        _id: -1,
      })
      .skip(skip)
      .limit(limit)
      .lean(),

    AdminAuditLog.countDocuments(filter),
  ]);

  return {
    logs: logs.map((log) => {
      const admin = log.adminId as unknown as {
        _id: { toString: () => string };
        email: string;
      } | null;

      return {
        id: log._id.toString(),

        admin: admin
          ? {
              id: admin._id.toString(),
              email: admin.email,
            }
          : null,

        action: log.action,
        targetType: log.targetType,
        targetId: log.targetId.toString(),

        details: log.details,

        createdAt: log.createdAt,
      };
    }),

    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      hasNextPage: page * limit < total,
      hasPreviousPage: page > 1,
    },
  };
};
