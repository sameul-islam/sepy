import mongoose from "mongoose";
import bcrypt from "bcryptjs";

import Customer from "../models/Customer.js";
import CustomerSession from "../models/CustomerSession.js";

import AppError from "../utils/AppError.js";

import { consumeCustomerGoogleReauthGrant } from "./consume-customer-google-reauth-grant.service.js";

interface CreateCustomerPasswordInput {
  customerId: string;
  customerSessionId: string;
  grantToken: string;
  newPassword: string;
}

export const createCustomerPassword = async (
  input: CreateCustomerPasswordInput,
): Promise<void> => {
  const customer = await Customer.findOne({
    _id: input.customerId,
    status: "active",
    emailVerifiedAt: { $ne: null },
  }).select("+passwordHash");

  if (!customer) {
    throw new AppError("Customer account not found", 404);
  }

  if (customer.passwordHash) {
    throw new AppError("A password already exists for this account", 409);
  }

  const session = await CustomerSession.findOne({
    _id: input.customerSessionId,
    customerId: input.customerId,
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  });

  if (!session) {
    throw new AppError("Your session has expired", 401);
  }

  const passwordHash = await bcrypt.hash(input.newPassword, 12);

  const mongoSession = await mongoose.startSession();

  try {
    await mongoSession.withTransaction(async () => {
      // Consume the one-time Google verification grant
      // within the same transaction as password creation.
      await consumeCustomerGoogleReauthGrant({
        grantToken: input.grantToken,
        customerId: input.customerId,
        customerSessionId: input.customerSessionId,
        reauthPurpose: "create_password",
        session: mongoSession,
      });

      const result = await Customer.updateOne(
        {
          _id: input.customerId,
          status: "active",
          emailVerifiedAt: { $ne: null },
          passwordHash: { $exists: false },
        },
        {
          $set: {
            passwordHash,
          },
        },
        {
          session: mongoSession,
        },
      );

      if (result.modifiedCount !== 1) {
        throw new AppError("Unable to create password for this account", 409);
      }

      // Revoke all existing sessions after password creation.
      await CustomerSession.updateMany(
        {
          customerId: input.customerId,
          revokedAt: null,
        },
        {
          $set: {
            revokedAt: new Date(),
            previousRefreshTokenHash: null,
            encryptedSuccessorRefreshToken: null,
            refreshTokenRotatedAt: null,
            refreshRetryUntil: null,
          },
        },
        {
          session: mongoSession,
        },
      );
    });
  } finally {
    await mongoSession.endSession();
  }
};
