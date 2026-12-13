import type { ClientSession } from "mongoose";

import CloudinaryCleanupTask from "../models/CloudinaryCleanupTask.js";

import type { UploadPurpose } from "./cloudinary.service.js";

interface CleanupTaskInput {
  purpose: UploadPurpose;
  publicId: string;
}

const isDuplicateKeyError = (error: unknown): boolean => {
  if (typeof error !== "object" || error === null) {
    return false;
  }

  if ("code" in error && error.code === 11000) {
    return true;
  }

  if ("writeErrors" in error && Array.isArray(error.writeErrors)) {
    return error.writeErrors.some(isDuplicateKeyError);
  }

  if ("cause" in error) {
    return isDuplicateKeyError(error.cause);
  }

  return false;
};

export const enqueueCloudinaryCleanup = async (
  input: CleanupTaskInput,
  session?: ClientSession,
): Promise<void> => {
  await enqueueCloudinaryCleanupBatch([input], session);
};

export const enqueueCloudinaryCleanupBatch = async (
  tasks: CleanupTaskInput[],
  session?: ClientSession,
): Promise<void> => {
  const uniqueTasks = [
    ...new Map(
      tasks.map((task) => [`${task.purpose}:${task.publicId}`, task]),
    ).values(),
  ];

  if (uniqueTasks.length === 0) {
    return;
  }

  const options = session ? { session } : {};

  const now = new Date();

  // Reactivate previously skipped or failed tasks.
  await CloudinaryCleanupTask.bulkWrite(
    uniqueTasks.map(({ purpose, publicId }) => ({
      updateOne: {
        filter: {
          purpose,
          publicId,
          status: { $in: ["skipped", "failed"] },
        },
        update: {
          $set: {
            status: "pending",
            attempts: 0,
            nextAttemptAt: now,
          },
          $unset: {
            lockedUntil: 1,
            lockToken: 1,
            lastError: 1,
            completedAt: 1,
          },
        },
      },
    })),
    {
      ...options,
      ordered: false,
    },
  );

  // Insert missing tasks without resetting existing pending/completed tasks.
  try {
    await CloudinaryCleanupTask.bulkWrite(
      uniqueTasks.map(({ purpose, publicId }) => ({
        updateOne: {
          filter: {
            purpose,
            publicId,
          },
          update: {
            $setOnInsert: {
              purpose,
              publicId,
              status: "pending",
              attempts: 0,
              nextAttemptAt: now,
            },
          },
          upsert: true,
        },
      })),
      {
        ...options,
        ordered: false,
      },
    );
  } catch (error) {
    // A duplicate-key error can abort an active transaction.
    // Never run another query using an aboarted transaction session.

    if (session) {
      throw error;
    }

    if (!isDuplicateKeyError(error)) {
      throw error;
    }

    // Concurrent workers may have inserted the same tasks.
    // Verify that every requested task now exists.
    const existingTasks = await CloudinaryCleanupTask.find({
      $or: uniqueTasks.map(({ purpose, publicId }) => ({
        purpose,
        publicId,
      })),
    })
      .select("purpose publicId")
      .session(session ?? null)
      .lean();

    const existingKeys = new Set(
      existingTasks.map((task) => `${task.purpose}:${task.publicId}`),
    );

    const missingTasks = uniqueTasks.filter(
      (task) => !existingKeys.has(`${task.purpose}:${task.publicId}`),
    );

    if (missingTasks.length > 0) {
      throw error;
    }
  }
};
