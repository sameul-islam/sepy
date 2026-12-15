import { createHash, randomBytes } from "node:crypto";
import mongoose from "mongoose";

import Customer from "../models/Customer.js";
import CustomerEmailVerification from "../models/CustomerEmailVerification.js";

import AppError from "../utils/AppError.js";

const TOKEN_EXPIRY_MS = 30 * 60 * 1000;

const hashToken = (token: string): string => {
  return createHash("sha256").update(token).digest("hex");
};

interface CreateVerificationTokenResult {
  token: string;
  expiresAt: Date;
}

export const createCustomerEmailVerificationToken = async (
  customerId: string,
): Promise<CreateVerificationTokenResult> => {
  const token = randomBytes(32).toString("base64url");
  const tokenHash = hashToken(token);

  const expiresAt = new Date(Date.now() + TOKEN_EXPIRY_MS);

  await CustomerEmailVerification.findOneAndUpdate(
    { customerId },
    {
      $set: {
        tokenHash,
        expiresAt,
        consumedAt: null,
      },
    },
    {
      upsert: true,
      runValidators: true,
      setDefaultsOnInsert: true,
    },
  );

  return {
    token,
    expiresAt,
  };
};

export const verifyCustomerEmail = async (token: string): Promise<boolean> => {
  if (!token || token.length !== 43) {
    return false;
  }

  const tokenHash = hashToken(token);
  const now = new Date();

  const session = await mongoose.startSession();

  try {
    let verified = false;

    await session.withTransaction(async () => {
      verified = false;

      const verification = await CustomerEmailVerification.findOneAndUpdate(
        {
          tokenHash,
          expiresAt: { $gt: now },
          consumedAt: null,
        },
        {
          $set: {
            consumedAt: now,
          },
        },
        {
          new: true,
          session,
        },
      );

      if (!verification) {
        return;
      }

      const customer = await Customer.findOneAndUpdate(
        {
          _id: verification.customerId,
          status: "pending_verification",
          emailVerifiedAt: null,
        },
        {
          $set: {
            status: "active",
            emailVerifiedAt: now,
          },
        },
        {
          new: true,
          session,
        },
      );

      if (!customer) {
        throw new AppError("Invalid or expired verification link", 400);
      }

      verified = true;
    });

    return verified;
  } finally {
    await session.endSession();
  }
};
