import type { PipelineStage } from "mongoose";

import CustomerIdentity from "../models/CustomerIdentity.js";
import CustomerSession from "../models/CustomerSession.js";
import CustomerEmailVerification from "../models/CustomerEmailVerification.js";
import CustomerPasswordReset from "../models/CustomerPasswordReset.js";
import CustomerEmailChange from "../models/CustomerEmailChange.js";

import GoogleOAuthTransaction from "../models/GoogleOAuthTransaction.js";

type AuditCollection = {
  collection: string;
  issue: string;
  total: number;
  sampleIds: string[];
};

const SAMPLE_LIMIT = 10;

const inspectCustomerReference = async (
  model: {
    aggregate: <T = unknown>(
      pipeline: PipelineStage[],
    ) => {
      exec: () => Promise<T[]>;
    };
  },
  collection: string,
  issue: string,
): Promise<AuditCollection> => {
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
        samples: [{ $project: { _id: 1 } }, { $limit: SAMPLE_LIMIT }],
      },
    },
  ];

  type AuditResult = {
    metadata: Array<{ total: number }>;
    samples: Array<{ _id: unknown }>;
  };

  const [result] = await model.aggregate<AuditResult>(pipeline).exec();

  const total = result?.metadata[0]?.total ?? 0;

  return {
    collection,
    issue,
    total,
    sampleIds: (result?.samples ?? []).map((item) => String(item._id)),
  };
};

const inspectGoogleOAuthTransactions = async (): Promise<AuditCollection> => {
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
        samples: [{ $project: { _id: 1 } }, { $limit: SAMPLE_LIMIT }],
      },
    },
  ];

  type AuditResult = {
    metadata: Array<{ total: number }>;
    samples: Array<{ _id: unknown }>;
  };

  const [result] =
    await GoogleOAuthTransaction.aggregate<AuditResult>(pipeline).exec();

  return {
    collection: "GoogleOAuthTransaction",
    issue: "customer_or_session_reference_missing",
    total: result?.metadata[0]?.total ?? 0,
    sampleIds: (result?.samples ?? []).map((item) => String(item._id)),
  };
};

export const runDatabaseIntegrityAudit = async () => {
  const checks = await Promise.all([
    inspectCustomerReference(
      CustomerIdentity,
      "CustomerIdentity",
      "customer_reference_missing",
    ),
    inspectCustomerReference(
      CustomerSession,
      "CustomerSession",
      "customer_reference_missing",
    ),
    inspectCustomerReference(
      CustomerEmailVerification,
      "CustomerEmailVerification",
      "customer_reference_missing",
    ),
    inspectCustomerReference(
      CustomerPasswordReset,
      "CustomerPasswordReset",
      "customer_reference_missing",
    ),
    inspectCustomerReference(
      CustomerEmailChange,
      "CustomerEmailChange",
      "customer_reference_missing",
    ),
    inspectGoogleOAuthTransactions(),
  ]);

  const issueCount = checks.reduce((sum, item) => sum + item.total, 0);

  return {
    status: issueCount === 0 ? "healthy" : "issues_found",
    summary: {
      collectionsChecked: checks.length,
      collectionsWithIssues: checks.filter((item) => item.total > 0).length,
      issueCount,
      sampleLimit: SAMPLE_LIMIT,
    },
    checks,
    generatedAt: new Date().toISOString(),
  };
};
