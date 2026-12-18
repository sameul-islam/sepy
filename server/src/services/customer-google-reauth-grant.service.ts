import { createHash, randomBytes } from "node:crypto";

import GoogleOAuthTransaction from "../models/GoogleOAuthTransaction.js";

import AppError from "../utils/AppError.js";

const REAUTH_GRANT_DURATION_MS = 5 * 60 * 1000;

interface IssueGoogleReauthGrantInput {
  transactionId: string;
  customerId: string;
  customerSessionId: string;
  reauthPurpose: "create_password" | "change_email";
}

export const issueGoogleReauthGrant = async (
  input: IssueGoogleReauthGrantInput,
): Promise<string> => {
  const grantToken = randomBytes(32).toString("base64url");

  const grantHash = createHash("sha256").update(grantToken).digest("hex");

  const now = new Date();

  const grantExpiresAt = new Date(now.getTime() + REAUTH_GRANT_DURATION_MS);

  const result = await GoogleOAuthTransaction.updateOne(
    {
      _id: input.transactionId,
      purpose: "reauthentication",
      reauthPurpose: input.reauthPurpose,
      customerId: input.customerId,
      customerSessionId: input.customerSessionId,
      expiresAt: { $gt: now },
      reauthGrantHash: null,
      reauthGrantConsumedAt: null,
    },
    {
      $set: {
        reauthGrantHash: grantHash,
        reauthGrantExpiresAt: grantExpiresAt,
      },
    },
  );

  if (result.modifiedCount !== 1) {
    throw new AppError("Google verification could not be completed", 400);
  }

  return grantToken;
};
