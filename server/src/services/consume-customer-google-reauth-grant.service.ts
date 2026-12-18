import { createHash } from "node:crypto";
import type { ClientSession } from "mongoose";

import GoogleOAuthTransaction from "../models/GoogleOAuthTransaction.js";

import AppError from "../utils/AppError.js";

interface ConsumeGoogleReauthGrantInput {
  grantToken: string;
  customerId: string;
  customerSessionId: string;
  reauthPurpose: "create_password" | "change_email";
  session?: ClientSession;
}

export const consumeCustomerGoogleReauthGrant = async (
  input: ConsumeGoogleReauthGrantInput,
): Promise<void> => {
  if (
    typeof input.grantToken !== "string" ||
    !input.grantToken ||
    input.grantToken.length > 200
  ) {
    throw new AppError("Google verification is required", 403);
  }

  const grantHash = createHash("sha256").update(input.grantToken).digest("hex");

  const now = new Date();

  // Atomically consume the grant.
  // Only one request can successfully consume it.
  const transaction = await GoogleOAuthTransaction.findOneAndUpdate(
    {
      purpose: "reauthentication",
      reauthPurpose: input.reauthPurpose,
      customerId: input.customerId,
      customerSessionId: input.customerSessionId,
      reauthGrantHash: grantHash,
      reauthGrantExpiresAt: { $gt: now },
      reauthGrantConsumedAt: null,
    },
    {
      $set: {
        reauthGrantConsumedAt: now,
      },
    },
    {
      returnDocument: "after",
      ...(input.session ? { session: input.session } : {}),
    },
  );

  if (!transaction) {
    throw new AppError(
      "Google verification is invalid, expired, or already used",
      403,
    );
  }
};
