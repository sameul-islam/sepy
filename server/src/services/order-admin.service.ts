import mongoose, { Types } from "mongoose";
import Variant from "../models/Variant.js";
import AdminAuditLog from "../models/AdminAuditLog.js";
import AppError from "../utils/AppError.js";
import type {
  AdminOrderVerificationInput,
  AdminOrderVerificationParams,
} from "../schemas/order-admin-action.schema.js";

import Order from "../models/Order.js";

import type {
  AdminOrderListQuery,
  AdminOrderDetailsParams,
} from "../schemas/order-admin.schema.js";

// 1. Get paginated admin order list.
export const getAdminOrders = async (query: AdminOrderListQuery) => {
  const {
    search,
    page,
    limit,
    status,
    verificationStatus,
    paymentStatus,
    sort,
  } = query;

  const skip = (page - 1) * limit;

  // Escape special regex characters in user input.
  const searchRegex = search
    ? new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i")
    : undefined;

  const filter: Record<string, unknown> = {};

  if (status !== undefined) {
    filter.status = status;
  }

  if (verificationStatus !== undefined) {
    filter["verification.status"] = verificationStatus;
  }

  if (paymentStatus !== undefined) {
    filter["payment.status"] = paymentStatus;
  }

  if (searchRegex) {
    filter.$or = [
      { orderNumber: searchRegex },
      { "customer.name": searchRegex },
      { "customer.phone": searchRegex },
      { "shippingAddress.phone": searchRegex },
    ];
  }

  const sortOptions: Record<
    AdminOrderListQuery["sort"],
    Record<string, 1 | -1>
  > = {
    newest: {
      createdAt: -1,
      _id: -1,
    },

    oldest: {
      createdAt: 1,
      _id: 1,
    },
  };

  const [orders, total] = await Promise.all([
    Order.find(filter)
      .select(
        [
          "_id",
          "orderNumber",
          "customer",
          "items.productName",
          "items.sku",
          "items.size",
          "items.color",
          "items.quantity",
          "items.unitPrice",
          "items.lineSubtotal",
          "totals",
          "currency",
          "payment.method",
          "payment.status",
          "status",
          "fulfillmentStatus",
          "verification",
          "createdAt",
          "updatedAt",
          "confirmedAt",
          "cancelledAt",
          "shippedAt",
          "deliveredAt",
        ].join(" "),
      )
      .sort(sortOptions[sort])
      .skip(skip)
      .limit(limit)
      .lean(),

    Order.countDocuments(filter),
  ]);

  return {
    orders,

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

// 2. Get a single order's complete admin details.
export const getAdminOrderById = async (params: AdminOrderDetailsParams) => {
  const order = await Order.findById(params.orderId)
    .select("+internalNote")
    .lean();

  if (!order) {
    throw new AppError("Order not found.", 404);
  }

  return order;
};

export const updateAdminOrderVerification = async (
  params: AdminOrderVerificationParams,
  adminId: string,
  input: AdminOrderVerificationInput,
) => {
  const session = await mongoose.startSession();

  try {
    let updatedOrder: Record<string, unknown> | null = null;

    await session.withTransaction(async () => {
      const now = new Date();

      const existingOrder = await Order.findById(params.orderId)
        .select(
          "_id orderNumber status verification stockReleasedAt stockReservedUntil items",
        )
        .session(session)
        .lean();

      if (!existingOrder) {
        throw new AppError("Order not found.", 404);
      }

      if (
        existingOrder.status !== "placed" ||
        !existingOrder.verification ||
        existingOrder.verification.status !== "pending" ||
        existingOrder.stockReleasedAt !== null
      ) {
        throw new AppError(
          "This order is no longer eligible for verification.",
          409,
        );
      }

      if (
        !existingOrder.stockReservedUntil ||
        existingOrder.stockReservedUntil <= now
      ) {
        throw new AppError(
          "Order reservation has expired. It can no longer be verified.",
          409,
        );
      }

      const isVerified = input.outcome === "verified";

      const updateFields = isVerified
        ? {
            status: "confirmed",
            "verification.status": "verified",
            "verification.method": input.method,
            "verification.verifiedAt": now,
            "verification.verifiedBy": new Types.ObjectId(adminId),
            confirmedAt: now,
          }
        : {
            status: "cancelled",
            "verification.status": "failed",
            "verification.method": input.method,
            cancelledAt: now,
            stockReleasedAt: now,
          };

      const order = await Order.findOneAndUpdate(
        {
          _id: params.orderId,
          status: "placed",
          "verification.status": "pending",
          stockReleasedAt: null,
          stockReservedUntil: { $gt: now },
        },
        {
          $set: updateFields,
        },
        {
          new: true,
          session,
          runValidators: true,
        },
      )
        .select(
          "_id orderNumber status verification confirmedAt cancelledAt stockReleasedAt",
        )
        .lean();

      if (!order) {
        throw new AppError(
          "Order status changed or reservation expired. Please refresh and try again.",
          409,
        );
      }

      const restoredStockItems: Array<{
        variantId: string;
        sku: string;
        productName: string;
        quantity: number;
      }> = [];

      if (!isVerified) {
        for (const item of existingOrder.items) {
          const stockUpdate = await Variant.updateOne(
            {
              _id: item.variantId,
            },
            {
              $inc: {
                stock: item.quantity,
              },
            },
            {
              session,
            },
          );

          if (stockUpdate.matchedCount !== 1) {
            throw new AppError(
              `Unable to restore stock for variant ${item.variantId.toString()}.`,
              409,
            );
          }

          restoredStockItems.push({
            variantId: item.variantId.toString(),
            sku: item.sku,
            productName: item.productName,
            quantity: item.quantity,
          });
        }
      }

      await AdminAuditLog.create(
        [
          {
            adminId: new Types.ObjectId(adminId),
            action: isVerified ? "order.verified" : "order.cancelled",
            targetType: "order",
            targetId: existingOrder._id,

            details: isVerified
              ? {
                  previousStatus: "placed",
                  newStatus: "confirmed",
                  verificationMethod: input.method,
                  verifiedAt: now,
                  note: input.note ?? null,
                }
              : {
                  previousStatus: "placed",
                  newStatus: "cancelled",
                  verificationMethod: input.method,
                  failureReason: input.failureReason,
                  cancelledAt: now,
                  note: input.note ?? null,

                  stockRestoration: {
                    status: "completed",
                    itemCount: restoredStockItems.length,
                    totalUnits: restoredStockItems.reduce(
                      (total, item) => total + item.quantity,
                      0,
                    ),
                    items: restoredStockItems,
                  },
                },
          },
        ],
        { session },
      );

      updatedOrder = order as Record<string, unknown>;
    });

    if (!updatedOrder) {
      throw new AppError("Unable to update order verification.", 500);
    }

    return updatedOrder;
  } finally {
    await session.endSession();
  }
};
