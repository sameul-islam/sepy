import AdminAuditLog from "../models/AdminAuditLog.js";
import type { AdminAuditListQuery } from "../schemas/admin-audit.schema.js";

type AuditDetails = Record<string, unknown> | null;

const getAuditEventPresentation = (action: string, details: AuditDetails) => {
  const value = details ?? {};

  const previousStatus =
    typeof value.previousStatus === "string" ? value.previousStatus : "unknown";

  const newStatus =
    typeof value.newStatus === "string" ? value.newStatus : "unknown";

  switch (action) {
    case "customer.status_changed":
      return {
        eventTitle: "Customer status changed",
        eventDescription:
          `Customer status changed from ${previousStatus} to ${newStatus}. ` +
          `${typeof value.sessionsRevoked === "number" ? value.sessionsRevoked : 0} active sessions revoked.`,
      };

    case "customer.deleted": {
      const deletedRecords =
        value.deletedRecords && typeof value.deletedRecords === "object"
          ? (value.deletedRecords as Record<string, unknown>)
          : {};

      const totalDeletedRecords = Object.values(deletedRecords).reduce<number>(
        (total, count) => total + (typeof count === "number" ? count : 0),
        0,
      );

      return {
        eventTitle: "Customer permanently deleted",
        eventDescription:
          `Customer account and related records were deleted. ` +
          `${totalDeletedRecords} records were removed across ` +
          `${Object.keys(deletedRecords).length} record categories.`,
      };
    }

    case "order.verified": {
      const method =
        typeof value.verificationMethod === "string"
          ? value.verificationMethod.replaceAll("_", " ")
          : "unknown";

      return {
        eventTitle: "Order verified and confirmed",
        eventDescription:
          `Order verification succeeded through ${method}. ` +
          `Order status changed from ${previousStatus} to ${newStatus}.`,
      };
    }

    case "order.cancelled": {
      const reason =
        typeof value.failureReason === "string"
          ? value.failureReason
          : "No failure reason provided";

      const stockRestoration =
        value.stockRestoration && typeof value.stockRestoration === "object"
          ? (value.stockRestoration as Record<string, unknown>)
          : null;

      const restoredItems = Array.isArray(stockRestoration?.items)
        ? stockRestoration.items.length
        : 0;

      const restoredUnits =
        typeof stockRestoration?.totalUnits === "number"
          ? stockRestoration.totalUnits
          : 0;

      return {
        eventTitle: "Order verification failed and order cancelled",
        eventDescription:
          `Order status changed from ${previousStatus} to ${newStatus}. ` +
          `Reason: ${reason}. ` +
          `Stock restoration: ${restoredUnits} units across ` +
          `${restoredItems} product variants.`,
      };
    }

    case "order.expired": {
      const stockRestoration =
        value.stockRestoration && typeof value.stockRestoration === "object"
          ? (value.stockRestoration as Record<string, unknown>)
          : null;

      const restoredItems = Array.isArray(stockRestoration?.items)
        ? stockRestoration.items.length
        : 0;

      const restoredUnits =
        typeof stockRestoration?.totalUnits === "number"
          ? stockRestoration.totalUnits
          : 0;

      const reservedUntil =
        value.stockReservedUntil instanceof Date
          ? value.stockReservedUntil.toISOString()
          : typeof value.stockReservedUntil === "string"
            ? value.stockReservedUntil
            : null;

      return {
        eventTitle: "Order automatically expired and cancelled",
        eventDescription:
          `Order status changed from ${previousStatus} to ${newStatus} ` +
          `because phone verification was not completed before the reservation expired. ` +
          `Stock restoration: ${restoredUnits} units across ` +
          `${restoredItems} product variants.` +
          (reservedUntil ? ` Reservation expired at ${reservedUntil}.` : ""),
      };
    }

    default:
      return {
        eventTitle: "Administrative action",
        eventDescription: `Administrative action recorded: ${action}.`,
      };
  }
};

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

      const details = log.details as AuditDetails;

      const presentation = getAuditEventPresentation(log.action, details);

      return {
        id: log._id.toString(),

        eventTitle: presentation.eventTitle,
        eventDescription: presentation.eventDescription,

        admin: admin
          ? {
              id: admin._id.toString(),
              email: admin.email,
            }
          : null,

        action: log.action,
        targetType: log.targetType,
        targetId: log.targetId.toString(),

        details,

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
