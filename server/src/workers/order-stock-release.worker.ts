import { setTimeout as sleep } from "node:timers/promises";
import mongoose from "mongoose";

import connectDatabase from "../config/database.js";
import Order from "../models/Order.js";
import Variant from "../models/Variant.js";

const POLL_INTERVAL_MS = 5000;
const BATCH_SIZE = 25;
const DATABASE_RETRY_MS = 5000;

let isStopping = false;

process.once("SIGINT", () => {
  isStopping = true;
});

process.once("SIGTERM", () => {
  isStopping = true;
});

/**
 * Releases stock for an expired, unverified order.
 *
 * The order update and inventory restoration happen inside
 * one MongoDB transaction to prevent partial stock releases.
 */
const releaseExpiredOrderStock = async (
  orderId: mongoose.Types.ObjectId,
): Promise<boolean> => {
  const session = await mongoose.startSession();

  try {
    let released = false;

    await session.withTransaction(async () => {
      const now = new Date();

      // Claim the order inside the transaction.
      // Only one worker can successfully transition this order.
      const order = await Order.findOneAndUpdate(
        {
          _id: orderId,
          status: "placed",
          "verification.status": "pending",
          stockReleasedAt: null,
          stockReservedUntil: { $lte: now },
        },
        {
          $set: {
            status: "cancelled",
            "verification.status": "failed",
            cancelledAt: now,
            stockReleasedAt: now,
          },
        },
        {
          new: true,
          session,
        },
      );

      if (!order) {
        return;
      }

      // Restore every reserved variant quantity.
      for (const item of order.items) {
        const result = await Variant.updateOne(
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

        if (result.matchedCount !== 1) {
          throw new Error(
            `Unable to restore stock for variant ${item.variantId} in order ${order.orderNumber}.`,
          );
        }
      }

      released = true;
    });

    return released;
  } finally {
    await session.endSession();
  }
};

/**
 * Finds expired orders and attempts to release their stock.
 */
const processExpiredOrders = async (): Promise<void> => {
  const now = new Date();

  const expiredOrders = await Order.find({
    status: "placed",
    "verification.status": "pending",
    stockReleasedAt: null,
    stockReservedUntil: { $lte: now },
  })
    .select("_id")
    .sort({ stockReservedUntil: 1 })
    .limit(BATCH_SIZE)
    .lean();

  for (const order of expiredOrders) {
    if (isStopping) return;

    try {
      const released = await releaseExpiredOrderStock(order._id);

      if (released) {
        console.info(
          "Expired order stock released successfully:",
          order._id.toString(),
        );
      }
    } catch (error) {
      console.error(
        "Failed to release expired order stock:",
        order._id.toString(),
        error,
      );
    }
  }
};

/**
 * Worker entry point.
 */
const startWorker = async (): Promise<void> => {
  await connectDatabase();

  console.info("SEPY order stock release worker started.");

  try {
    while (!isStopping) {
      try {
        await processExpiredOrders();
        await sleep(POLL_INTERVAL_MS);
      } catch (error) {
        console.error("Order stock release worker iteration failed:", error);

        await sleep(DATABASE_RETRY_MS);
      }
    }
  } finally {
    await mongoose.disconnect();

    console.info("SEPY order stock release worker stopped.");
  }
};

void startWorker().catch((error: unknown) => {
  console.error("SEPY order stock release worker failed:", error);
  process.exitCode = 1;
});
