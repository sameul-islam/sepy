import { randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import mongoose from "mongoose";

import connectDatabase from "../config/database.js";
import CloudinaryCleanupTask from "../models/CloudinaryCleanupTask.js";
import { deleteUnusedImageAsset } from "../services/cloudinary.service.js";
import AppError from "../utils/AppError.js";

const POLL_INTERVAL_MS = 3000;
const LOCK_DURATION_MS = 5 * 60 * 1000;
const LOCK_RENEW_INTERVAL_MS = 60 * 1000;

const RECOVERY_INTERVAL_MS = 60 * 1000;

const MAX_ATTEMPTS = 12;
const BASE_RETRY_MS = 30 * 1000;
const MAX_RETRY_MS = 6 * 60 * 60 * 1000;

const DATABASE_RETRY_MS = 5000;

let isStopping = false;
let lastRecoveryAt = 0;

process.once("SIGINT", () => {
  isStopping = true;
});

process.once("SIGTERM", () => {
  isStopping = true;
});

const recoverExpiredTasks = async (): Promise<void> => {
  const now = new Date();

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

  lastRecoveryAt = Date.now();
};

const claimNextTask = async () => {
  const now = new Date();

  if (Date.now() - lastRecoveryAt >= RECOVERY_INTERVAL_MS) {
    await recoverExpiredTasks();
  }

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
      returnDocument: "after",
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
): Promise<boolean> => {
  const result = await CloudinaryCleanupTask.updateOne(
    {
      _id: taskId,
      lockToken,
      status: "processing",
    },
    update,
  );

  return result.matchedCount === 1;
};

const processTask = async (
  task: NonNullable<Awaited<ReturnType<typeof claimNextTask>>>,
): Promise<void> => {
  const lockToken = task.lockToken;

  if (!lockToken) return;

  let heartbeatInProgress = false;
  let heartbeatPromise: Promise<void> | undefined;
  let leaseLost = false;

  const heartbeatTimer = setInterval(() => {
    if (heartbeatInProgress || leaseLost) return;

    heartbeatInProgress = true;

    heartbeatPromise = (async () => {
      try {
        const result = await CloudinaryCleanupTask.updateOne(
          {
            _id: task._id,
            lockToken,
            status: "processing",
          },
          {
            $set: {
              lockedUntil: new Date(Date.now() + LOCK_DURATION_MS),
            },
          },
        );

        if (result.matchedCount !== 1) {
          leaseLost = true;

          console.warn("Cloudinary cleanup lease lost:", task.publicId);
        }
      } catch (error) {
        leaseLost = true;

        console.error(
          "Cloudinary cleanup lease renewal failed. Task ownership is considered lost:",
          task.publicId,
          error,
        );
      } finally {
        heartbeatInProgress = false;
      }
    })();
  }, LOCK_RENEW_INTERVAL_MS);

  try {
    await deleteUnusedImageAsset(task.purpose, task.publicId);

    if (leaseLost) {
      console.warn(
        "Cleanup completed but task ownership was lost:",
        task.publicId,
      );

      return;
    }

    const updated = await updateTask(task._id, lockToken, {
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

    if (!updated) {
      console.warn(
        "Unable to mark completed task because ownership changed:",
        task.publicId,
      );

      return;
    }

    console.info("Cloudinary cleanup completed:", task.publicId);
  } catch (error) {
    if (leaseLost) return;

    const statusCode = error instanceof AppError ? error.statusCode : 0;

    const message =
      error instanceof Error
        ? error.message.slice(0, 2000)
        : "Unknown Cloudinary cleanup error";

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
  } finally {
    clearInterval(heartbeatTimer);

    if (heartbeatPromise) {
      await heartbeatPromise;
    }
  }
};

const startWorker = async (): Promise<void> => {
  await connectDatabase();

  console.info("SEPY Cloudinary cleanup worker started.");

  try {
    while (!isStopping) {
      try {
        const task = await claimNextTask();

        if (!task) {
          await sleep(POLL_INTERVAL_MS);
          continue;
        }

        await processTask(task);
      } catch (error) {
        console.error("Cloudinary cleanup worker iteration failed:", error);

        await sleep(DATABASE_RETRY_MS);
      }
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
