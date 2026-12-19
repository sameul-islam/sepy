import type { PipelineStage } from "mongoose";

import CustomerIdentity from "../models/CustomerIdentity.js";
import CustomerSession from "../models/CustomerSession.js";
import CustomerEmailVerification from "../models/CustomerEmailVerification.js";
import CustomerPasswordReset from "../models/CustomerPasswordReset.js";
import CustomerEmailChange from "../models/CustomerEmailChange.js";

import GoogleOAuthTransaction from "../models/GoogleOAuthTransaction.js";

const PREVIEW_SAMPLE_LIMIT = 100;

type OrphanPreview = {
  collection: string;
  issue: string;
  total: number;
  sampleIds: string[];
  truncated: boolean;
};

const inspectOrphanRecords = async (
  model: {
    aggregate: <T = unknown>(
      pipeline: PipelineStage[],
    ) => {
      exec: () => Promise<T[]>;
    };
  },
  collection: string,
): Promise<OrphanPreview> => {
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
      $facet: {
        metadata: [{ $count: "total" }],
        samples: [
          { $sort: { _id: 1 } },
          { $limit: PREVIEW_SAMPLE_LIMIT },
          { $project: { _id: 1 } },
        ],
      },
    },
  ];

  type PreviewResult = {
    metadata: Array<{ total: number }>;
    samples: Array<{ _id: unknown }>;
  };

  const [result] = await model.aggregate<PreviewResult>(pipeline).exec();

  const total = result?.metadata[0]?.total ?? 0;

  return {
    collection,
    issue: "customer_reference_missing",
    total,
    sampleIds: (result?.samples ?? []).map((item) => String(item._id)),
    truncated: total > PREVIEW_SAMPLE_LIMIT,
  };
};

const inspectGoogleOAuthTransactions = async (): Promise<OrphanPreview> => {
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
    {
      $facet: {
        metadata: [{ $count: "total" }],
        samples: [
          { $sort: { _id: 1 } },
          { $limit: PREVIEW_SAMPLE_LIMIT },
          { $project: { _id: 1 } },
        ],
      },
    },
  ];

  type AuditResult = {
    metadata: Array<{ total: number }>;
    samples: Array<{ _id: unknown }>;
  };

  const [result] =
    await GoogleOAuthTransaction.aggregate<AuditResult>(pipeline).exec();

  const total = result?.metadata[0]?.total ?? 0;

  return {
    collection: "GoogleOAuthTransaction",
    issue: "customer_or_session_reference_missing",
    total,
    sampleIds: (result?.samples ?? []).map((item) => String(item._id)),
    truncated: total > PREVIEW_SAMPLE_LIMIT,
  };
};

export const previewDatabaseOrphans = async () => {
  const checks = await Promise.all([
    inspectOrphanRecords(CustomerIdentity, "CustomerIdentity"),
    inspectOrphanRecords(CustomerSession, "CustomerSession"),
    inspectOrphanRecords(
      CustomerEmailVerification,
      "CustomerEmailVerification",
    ),
    inspectOrphanRecords(CustomerPasswordReset, "CustomerPasswordReset"),
    inspectOrphanRecords(CustomerEmailChange, "CustomerEmailChange"),
    inspectGoogleOAuthTransactions(),
  ]);

  const totalOrphans = checks.reduce((sum, item) => sum + item.total, 0);

  return {
    status: totalOrphans === 0 ? "clean" : "orphans_found",

    summary: {
      collectionsChecked: checks.length,
      collectionsWithOrphans: checks.filter((item) => item.total > 0).length,
      totalOrphans,
      previewSampleLimit: PREVIEW_SAMPLE_LIMIT,
    },

    checks,

    generatedAt: new Date().toISOString(),
  };
};
