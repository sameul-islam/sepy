import { randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import mongoose from "mongoose";

import connectDatabase from "../config/database.js";
import CloudinaryCleanupTask from "../models/CloudinaryCleanupTask.js";
import { deleteUnusedImageAsset } from "../services/cloudinary.service.js";
import AppError from "../utils/AppError.js";

const POLL_INTERVAL_MS = 3000;
const LOCK_DURATION_MS = 5 * 60 * 1000;
const MAX_ATTEMPTS = 12;
const BASE_RETRY_MS = 30 * 1000;
const MAX_RETRY_MS = 6 * 60 * 60 * 1000;

let isStopping = false;

process.once("SIGINT", () => {
  isStopping = true;
});

process.once("SIGTERM", () => {
  isStopping = true;
});

const claimNextTask = async () => {
  const now = new Date();

  // Recover tasks whose worker crashed after claiming them.
  await CloudinaryCleanupTask.updateMany(
    {
      status: "processing",
      lockedUntil: { $lte: now },
      attempts: { $gte: MAX_ATTEMPTS },
    },
    {
      $set: {
        status: "failed",
        lastError: "Worker lease expired after maximum attempts.",
      },
      $unset: {
        lockedUntil: 1,
        lockToken: 1,
      },
    },
  );

  const lockToken = randomUUID();

  return CloudinaryCleanupTask.findOneAndUpdate(
    {
      attempts: { $lt: MAX_ATTEMPTS },
      $or: [
        {
          status: "pending",
          nextAttemptAt: { $lte: now },
        },
        {
          status: "processing",
          lockedUntil: { $lte: now },
        },
      ],
    },
    {
      $set: {
        status: "processing",
        lockedUntil: new Date(now.getTime() + LOCK_DURATION_MS),
        lockToken,
      },
      $inc: {
        attempts: 1,
      },
    },
    {
      new: true,
      sort: {
        nextAttemptAt: 1,
        createdAt: 1,
      },
    },
  ).lean();
};

const updateTask = async (
  taskId: mongoose.Types.ObjectId,
  lockToken: string,
  update: Record<string, unknown>,
) => {
  await CloudinaryCleanupTask.updateOne(
    {
      _id: taskId,
      lockToken,
      status: "processing",
    },
    update,
  );
};

const processTask = async (
  task: NonNullable<Awaited<ReturnType<typeof claimNextTask>>>,
): Promise<void> => {
  const lockToken = task.lockToken;

  if (!lockToken) return;

  try {
    await deleteUnusedImageAsset(task.purpose, task.publicId);

    await updateTask(task._id, lockToken, {
      $set: {
        status: "completed",
        completedAt: new Date(),
      },
      $unset: {
        lockedUntil: 1,
        lockToken: 1,
        lastError: 1,
      },
    });

    console.info("Cloudinary cleanup completed:", task.publicId);
  } catch (error) {
    const statusCode = error instanceof AppError ? error.statusCode : 0;

    const message =
      error instanceof Error
        ? error.message.slice(0, 2000)
        : "Unknown Cloudinary cleanup error";

    // A referenced image must never be deleted.
    // It is skipped until another cleanup request requeues it.
    if (statusCode === 409) {
      await updateTask(task._id, lockToken, {
        $set: {
          status: "skipped",
          lastError: message,
        },
        $unset: {
          lockedUntil: 1,
          lockToken: 1,
        },
      });

      return;
    }

    // Invalid requests are not useful to retry.
    if (statusCode >= 400 && statusCode < 500) {
      await updateTask(task._id, lockToken, {
        $set: {
          status: "failed",
          lastError: message,
        },
        $unset: {
          lockedUntil: 1,
          lockToken: 1,
        },
      });

      return;
    }

    if (task.attempts >= MAX_ATTEMPTS) {
      await updateTask(task._id, lockToken, {
        $set: {
          status: "failed",
          lastError: message,
        },
        $unset: {
          lockedUntil: 1,
          lockToken: 1,
        },
      });

      console.error("Cloudinary cleanup exhausted retries:", task.publicId);
      return;
    }

    const retryDelay = Math.min(
      BASE_RETRY_MS * 2 ** (task.attempts - 1),
      MAX_RETRY_MS,
    );

    await updateTask(task._id, lockToken, {
      $set: {
        status: "pending",
        nextAttemptAt: new Date(Date.now() + retryDelay),
        lastError: message,
      },
      $unset: {
        lockedUntil: 1,
        lockToken: 1,
      },
    });

    console.warn(`Cloudinary cleanup retry scheduled for ${task.publicId}`);
  }
};

const startWorker = async (): Promise<void> => {
  await connectDatabase();

  console.info("SEPY Cloudinary cleanup worker started.");

  try {
    while (!isStopping) {
      const task = await claimNextTask();

      if (!task) {
        await sleep(POLL_INTERVAL_MS);
        continue;
      }

      await processTask(task);
    }
  } finally {
    await mongoose.disconnect();
    console.info("SEPY Cloudinary cleanup worker stopped.");
  }
};

void startWorker().catch((error: unknown) => {
  console.error("Cloudinary cleanup worker failed:", error);
  process.exitCode = 1;
});
