import { createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";

import Customer from "../models/Customer.js";
import CustomerPasswordReset from "../models/CustomerPasswordReset.js";
import CustomerSession from "../models/CustomerSession.js";

import AppError from "../utils/AppError.js";

const BCRYPT_SALT_ROUNDS = 12;

const hashToken = (token: string): string => {
  return createHash("sha256").update(token).digest("hex");
};

interface ResetCustomerPasswordInput {
  token: string;
  password: string;
}

export const resetCustomerPassword = async ({
  token,
  password,
}: ResetCustomerPasswordInput): Promise<void> => {
  if (!token || token.length !== 43 || !/^[A-Za-z0-9_-]+$/.test(token)) {
    throw new AppError("Invalid or expired password reset link", 400);
  }

  // Hash the password before starting the transaction.
  const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

  const tokenHash = hashToken(token);
  const now = new Date();

  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      // Atomically consume the reset token.
      // A consumed, expired, or reused token cannot match.
      const resetRequest = await CustomerPasswordReset.findOneAndUpdate(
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
          returnDocument: "after",
          session,
        },
      );

      if (!resetRequest) {
        throw new AppError("Invalid or expired password reset link", 400);
      }

      // Update only an active, verified customer.
      const customer = await Customer.findOneAndUpdate(
        {
          _id: resetRequest.customerId,
          status: "active",
          emailVerifiedAt: { $ne: null },
        },
        {
          $set: {
            passwordHash,
          },
        },
        {
          returnDocument: "after",
          session,
        },
      ).select("_id");

      if (!customer) {
        throw new AppError("Unable to reset this account's password", 400);
      }

      // Revoke every existing customer session.
      // This also invalidates all previously issued refresh sessions.
      await CustomerSession.updateMany(
        {
          customerId: customer._id,
          revokedAt: null,
        },
        {
          $set: {
            revokedAt: now,
            previousRefreshTokenHash: null,
            encryptedSuccessorRefreshToken: null,
            refreshTokenRotatedAt: null,
            refreshRetryUntil: null,
          },
        },
        {
          session,
        },
      );
    });
  } finally {
    await session.endSession();
  }
};
