import mongoose, { type PipelineStage } from "mongoose";

import CustomerIdentity from "../models/CustomerIdentity.js";
import CustomerSession from "../models/CustomerSession.js";
import CustomerEmailVerification from "../models/CustomerEmailVerification.js";
import CustomerPasswordReset from "../models/CustomerPasswordReset.js";
import CustomerEmailChange from "../models/CustomerEmailChange.js";

import DatabaseMaintenanceLog from "../models/DatabaseMaintenanceLog.js";

import GoogleOAuthTransaction from "../models/GoogleOAuthTransaction.js";

import AppError from "../utils/AppError.js";

const MAX_ORPHANS_PER_RUN = 5000;

type CleanupCollection = {
  name: string;
  model: {
    aggregate: <T = unknown>(
      pipeline: PipelineStage[],
    ) => {
      session: (session: mongoose.ClientSession) => {
        exec: () => Promise<T[]>;
      };
    };
    deleteMany: (
      filter: Record<string, unknown>,
      options: { session: mongoose.ClientSession },
    ) => Promise<{ deletedCount: number }>;
  };
};

const collections: CleanupCollection[] = [
  {
    name: "CustomerIdentity",
    model: CustomerIdentity,
  },
  {
    name: "CustomerSession",
    model: CustomerSession,
  },
  {
    name: "CustomerEmailVerification",
    model: CustomerEmailVerification,
  },
  {
    name: "CustomerPasswordReset",
    model: CustomerPasswordReset,
  },
  {
    name: "CustomerEmailChange",
    model: CustomerEmailChange,
  },
];

type OrphanDocument = {
  _id: mongoose.Types.ObjectId;
};

const findOrphanIds = async (
  collection: CleanupCollection,
  session: mongoose.ClientSession,
): Promise<mongoose.Types.ObjectId[]> => {
  const pipeline: PipelineStage[] = [
    {
      $lookup: {
        from: "customers",
        localField: "customerId",
        foreignField: "_id",
        as: "customerReference",
      },
    },
    {
      $match: {
        customerReference: { $size: 0 },
      },
    },
    {
      $sort: {
        _id: 1,
      },
    },
    {
      $limit: MAX_ORPHANS_PER_RUN + 1,
    },
    {
      $project: {
        _id: 1,
      },
    },
  ];

  const records = await collection.model
    .aggregate<OrphanDocument>(pipeline)
    .session(session)
    .exec();

  if (records.length > MAX_ORPHANS_PER_RUN) {
    throw new AppError(
      "Orphan count exceeds the safe cleanup limit. Manual review is required.",
      409,
    );
  }

  return records.map((record) => record._id);
};

const findOrphanGoogleOAuthTransactionIds = async (
  session: mongoose.ClientSession,
): Promise<mongoose.Types.ObjectId[]> => {
  const pipeline: PipelineStage[] = [
    {
      $lookup: {
        from: "customers",
        localField: "customerId",
        foreignField: "_id",
        as: "customerReference",
      },
    },
    {
      $lookup: {
        from: "customersessions",
        localField: "customerSessionId",
        foreignField: "_id",
        as: "sessionReference",
      },
    },
    {
      $match: {
        $or: [
          {
            customerId: { $ne: null },
            customerReference: { $size: 0 },
          },
          {
            customerSessionId: { $ne: null },
            sessionReference: { $size: 0 },
          },
          {
            purpose: "reauthentication",
            $or: [{ customerId: null }, { customerSessionId: null }],
          },
        ],
      },
    },
    { $sort: { _id: 1 } },
    { $limit: MAX_ORPHANS_PER_RUN + 1 },
    { $project: { _id: 1 } },
  ];

  const records = await GoogleOAuthTransaction.aggregate<OrphanDocument>(
    pipeline,
  )
    .session(session)
    .exec();

  if (records.length > MAX_ORPHANS_PER_RUN) {
    throw new AppError(
      "Google OAuth orphan count exceeds the safe cleanup limit. Manual review is required.",
      409,
    );
  }

  return records.map((record) => record._id);
};

export const cleanupDatabaseOrphans = async (adminId: string) => {
  const session = await mongoose.startSession();

  let cleanupResult:
    | {
        operationId: string;
        totalDeleted: number;
        collections: Array<{
          collectionName: string;
          deletedCount: number;
        }>;
        completedAt: string;
      }
    | undefined;

  try {
    await session.withTransaction(async () => {
      const operationId = new mongoose.Types.ObjectId();

      const orphanRecordsByCollection: Array<{
        collection: CleanupCollection;
        orphanIds: mongoose.Types.ObjectId[];
      }> = [];

      for (const collection of collections) {
        const orphanIds = await findOrphanIds(collection, session);

        orphanRecordsByCollection.push({
          collection,
          orphanIds,
        });
      }

      const googleOAuthOrphanIds =
        await findOrphanGoogleOAuthTransactionIds(session);

      const totalOrphans =
        orphanRecordsByCollection.reduce(
          (total, item) => total + item.orphanIds.length,
          0,
        ) + googleOAuthOrphanIds.length;

      if (totalOrphans > MAX_ORPHANS_PER_RUN) {
        throw new AppError(
          "Total orphan count exceeds the safe cleanup limit. Manual review is required.",
          409,
        );
      }

      const collectionsResult: Array<{
        collectionName: string;
        deletedCount: number;
      }> = [];

      let totalDeleted = 0;

      for (const { collection, orphanIds } of orphanRecordsByCollection) {
        const deleteResult =
          orphanIds.length === 0
            ? { deletedCount: 0 }
            : await collection.model.deleteMany(
                {
                  _id: {
                    $in: orphanIds,
                  },
                },
                {
                  session,
                },
              );

        if (deleteResult.deletedCount !== orphanIds.length) {
          throw new AppError(
            `Cleanup verification failed for ${collection.name}`,
            409,
          );
        }

        collectionsResult.push({
          collectionName: collection.name,
          deletedCount: deleteResult.deletedCount,
        });

        totalDeleted += deleteResult.deletedCount;
      }

      const googleOAuthDeleteResult =
        googleOAuthOrphanIds.length === 0
          ? { deletedCount: 0 }
          : await GoogleOAuthTransaction.deleteMany(
              {
                _id: {
                  $in: googleOAuthOrphanIds,
                },
              },
              {
                session,
              },
            );

      if (
        googleOAuthDeleteResult.deletedCount !== googleOAuthOrphanIds.length
      ) {
        throw new AppError(
          "Cleanup verification failed for GoogleOAuthTransaction",
          409,
        );
      }

      collectionsResult.push({
        collectionName: "GoogleOAuthTransaction",
        deletedCount: googleOAuthDeleteResult.deletedCount,
      });

      totalDeleted += googleOAuthDeleteResult.deletedCount;

      const completedAt = new Date();

      await DatabaseMaintenanceLog.create(
        [
          {
            adminId,
            action: "orphan.cleanup",
            operationId,
            totalDeleted,
            collections: collectionsResult,
            completedAt,
          },
        ],
        {
          session,
        },
      );

      cleanupResult = {
        operationId: operationId.toString(),
        totalDeleted,
        collections: collectionsResult,
        completedAt: completedAt.toISOString(),
      };
    });
  } finally {
    await session.endSession();
  }

  if (!cleanupResult) {
    throw new AppError("Database orphan cleanup failed", 500);
  }

  return cleanupResult;
};
