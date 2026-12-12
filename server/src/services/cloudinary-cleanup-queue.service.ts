import type { ClientSession } from "mongoose";
import CloudinaryCleanupTask from "../models/CloudinaryCleanupTask.js";
import type { UploadPurpose } from "./cloudinary.service.js";

interface CleanupTaskInput {
  purpose: UploadPurpose;
  publicId: string;
}

export const enqueueCloudinaryCleanup = async (
  input: CleanupTaskInput,
  session?: ClientSession,
): Promise<void> => {
  const { purpose, publicId } = input;
  const now = new Date();
  const options = session ? { session } : {};

  // Previously skipped or failed tasks can be retried
  // when another cleanup request is received.
  await CloudinaryCleanupTask.updateOne(
    {
      purpose,
      publicId,
      status: { $in: ["skipped", "failed"] },
    },
    {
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
    options,
  );

  // The unique index prevents duplicate tasks.
  await CloudinaryCleanupTask.updateOne(
    { purpose, publicId },
    {
      $setOnInsert: {
        purpose,
        publicId,
        status: "pending",
        attempts: 0,
        nextAttemptAt: now,
      },
    },
    {
      ...options,
      upsert: true,
    },
  );
};

export const enqueueCloudinaryCleanupBatch = async (
  tasks: CleanupTaskInput[],
  session?: ClientSession,
): Promise<void> => {
  const uniqueTasks = new Map(
    tasks.map((task) => [`${task.purpose}:${task.publicId}`, task]),
  );

  for (const task of uniqueTasks.values()) {
    await enqueueCloudinaryCleanup(task, session);
  }
};
