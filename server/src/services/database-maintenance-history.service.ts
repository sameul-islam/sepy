import DatabaseMaintenanceLog from "../models/DatabaseMaintenanceLog.js";

import type { DatabaseMaintenanceHistoryQuery } from "../schemas/database-maintenance.schema.js";

export const getDatabaseMaintenanceHistory = async (
  query: DatabaseMaintenanceHistoryQuery,
) => {
  const { page, limit, action, adminId } = query;

  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = {};

  if (action) {
    filter.action = action;
  }

  if (adminId) {
    filter.adminId = adminId;
  }

  const [logs, total] = await Promise.all([
    DatabaseMaintenanceLog.find(filter)
      .select(
        "_id adminId action operationId totalDeleted collections completedAt createdAt",
      )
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

    DatabaseMaintenanceLog.countDocuments(filter),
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

        operationId: log.operationId.toString(),

        totalDeleted: log.totalDeleted,

        collections: log.collections.map((item) => ({
          collection:
            typeof item.collectionName === "string" &&
            item.collectionName.trim()
              ? item.collectionName
              : "Unknown collection",
          deletedCount:
            typeof item.deletedCount === "number" ? item.deletedCount : 0,
        })),

        completedAt: log.completedAt,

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
