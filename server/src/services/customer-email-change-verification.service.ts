import mongoose from "mongoose";
import { createHash } from "node:crypto";

import Customer from "../models/Customer.js";
import CustomerEmailChange from "../models/CustomerEmailChange.js";
import CustomerSession from "../models/CustomerSession.js";
import CustomerIdentity from "../models/CustomerIdentity.js";

import AppError from "../utils/AppError.js";

const hashToken = (token: string): string =>
  createHash("sha256").update(token).digest("hex");

export const verifyCustomerEmailChange = async (
  token: string,
): Promise<void> => {
  const tokenHash = hashToken(token);
  const now = new Date();

  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      // Find a valid, unused email-change request.
      const emailChange = await CustomerEmailChange.findOne({
        tokenHash,
        consumedAt: null,
        expiresAt: { $gt: now },
      })
        .select("+tokenHash")
        .session(session);

      if (!emailChange) {
        throw new AppError("Invalid or expired email change link", 400);
      }

      // Ensure the customer still has this pending email.
      const customer = await Customer.findOne({
        _id: emailChange.customerId,
        status: "active",
        emailVerifiedAt: { $ne: null },
        pendingEmail: emailChange.pendingEmail,
        pendingEmailExpiresAt: { $gt: now },
      }).session(session);

      if (!customer) {
        throw new AppError("Invalid or expired email change link", 400);
      }

      // Check both current and pending email addresses.
      const existingCustomer = await Customer.findOne({
        _id: { $ne: customer._id },
        $or: [
          { email: emailChange.pendingEmail },
          { pendingEmail: emailChange.pendingEmail },
        ],
      }).session(session);

      if (existingCustomer) {
        throw new AppError("This email address is unavailable", 409);
      }

      // Check whether the customer already has a Google identity.
      const existingGoogleIdentity = await CustomerIdentity.findOne({
        customerId: customer._id,
        provider: "google",
      }).session(session);

      const googleIdentityReplacementAllowed = Boolean(
        existingGoogleIdentity && customer.email !== emailChange.pendingEmail,
      );

      // Update the customer's email and clear the pending email.
      const updatedCustomer = await Customer.updateOne(
        {
          _id: customer._id,
          email: customer.email,
          pendingEmail: emailChange.pendingEmail,
          pendingEmailExpiresAt: { $gt: now },
          status: "active",
        },
        {
          $set: {
            email: emailChange.pendingEmail,
            pendingEmail: null,
            pendingEmailExpiresAt: null,
            googleIdentityReplacementAllowed,
          },
        },
        {
          session,
          runValidators: true,
        },
      );

      if (updatedCustomer.modifiedCount !== 1) {
        throw new AppError(
          "Unable to update email address. Please try again.",
          409,
        );
      }

      // Consume the verification request.
      const consumedRequest = await CustomerEmailChange.updateOne(
        {
          _id: emailChange._id,
          consumedAt: null,
          expiresAt: { $gt: now },
        },
        {
          $set: {
            consumedAt: now,
          },
        },
        { session },
      );

      if (consumedRequest.modifiedCount !== 1) {
        throw new AppError("Invalid or expired email change link", 400);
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
        { session },
      );
    });
  } catch (error: unknown) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      throw new AppError("This email address is unavailable", 409);
    }

    throw error;
  } finally {
    await session.endSession();
  }
};
