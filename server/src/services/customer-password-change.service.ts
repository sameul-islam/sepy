import bcrypt from "bcryptjs";
import mongoose from "mongoose";

import Customer from "../models/Customer.js";
import CustomerSession from "../models/CustomerSession.js";

import AppError from "../utils/AppError.js";

const BCRYPT_SALT_ROUNDS = 12;

interface ChangeCustomerPasswordInput {
  customerId: string;
  currentPassword: string;
  newPassword: string;
}

export const changeCustomerPassword = async ({
  customerId,
  currentPassword,
  newPassword,
}: ChangeCustomerPasswordInput): Promise<void> => {
  const customer = await Customer.findOne({
    _id: customerId,
    status: "active",
    emailVerifiedAt: { $ne: null },
  }).select("+passwordHash");

  if (!customer) {
    throw new AppError("Customer account not found", 404);
  }

  if (!customer.passwordHash) {
  throw new AppError(
    "This account uses Google sign-in and does not have a password.",
    400,
  );
}

  const passwordMatches = await bcrypt.compare(
    currentPassword,
    customer.passwordHash,
  );

  if (!passwordMatches) {
    throw new AppError("Current password is incorrect", 401);
  }

  if (currentPassword === newPassword) {
    throw new AppError(
      "New password must be different from the current password",
      400,
    );
  }

  const newPasswordHash = await bcrypt.hash(newPassword, BCRYPT_SALT_ROUNDS);

  const now = new Date();
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      // Update the password only if it has not changed
      // since the initial verification.
      const updateResult = await Customer.updateOne(
        {
          _id: customer._id,
          status: "active",
          emailVerifiedAt: { $ne: null },
          passwordHash: customer.passwordHash,
        },
        {
          $set: {
            passwordHash: newPasswordHash,
          },
        },
        {
          session,
        },
      );

      if (updateResult.modifiedCount !== 1) {
        throw new AppError(
          "Password could not be changed. Please try again.",
          409,
        );
      }

      // Revoke all existing customer sessions.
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
