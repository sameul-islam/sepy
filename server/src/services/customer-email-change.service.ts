import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { createHash, randomBytes } from "node:crypto";

import Customer from "../models/Customer.js";
import CustomerEmailChange from "../models/CustomerEmailChange.js";
import AppError from "../utils/AppError.js";

import {
  sendCustomerEmailChangeNotificationEmail,
  sendCustomerEmailChangeVerificationEmail,
} from "./customer-email-change-email.service.js";

import { consumeCustomerGoogleReauthGrant } from "./consume-customer-google-reauth-grant.service.js";

import type { RequestCustomerEmailChangeInput } from "../schemas/customer-email-change.schema.js";

const EMAIL_CHANGE_TOKEN_EXPIRY_MS = 30 * 60 * 1000;

const hashToken = (token: string): string =>
  createHash("sha256").update(token).digest("hex");

export const requestCustomerEmailChange = async (
  customerId: string,
  customerSessionId: string,
  input: RequestCustomerEmailChangeInput,
  grantToken?: string,
): Promise<void> => {
  const customer = await Customer.findOne({
    _id: customerId,
    status: "active",
    emailVerifiedAt: { $ne: null },
  }).select("+passwordHash");

  if (!customer) {
    throw new AppError("Customer account not found", 404);
  }

  if (customer.passwordHash) {
    // Password-based accounts must continue using their current password.
    if (!input.currentPassword) {
      throw new AppError("Current password is required", 400);
    }

    const isPasswordValid = await bcrypt.compare(
      input.currentPassword,
      customer.passwordHash,
    );

    if (!isPasswordValid) {
      throw new AppError("Current password is incorrect", 401);
    }
  }

  if (customer.email === input.email) {
    throw new AppError(
      "New email address must be different from your current email",
      400,
    );
  }

  const token = randomBytes(32).toString("base64url");
  const tokenHash = hashToken(token);

  const expiresAt = new Date(Date.now() + EMAIL_CHANGE_TOKEN_EXPIRY_MS);

  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      // Clear expired or legacy pending email reservations.
      // Legacy reservations without an expiry are also cleared safely.
      await Customer.updateMany(
        {
          pendingEmail: { $type: "string" },
          $or: [
            { pendingEmailExpiresAt: { $lte: new Date() } },
            { pendingEmailExpiresAt: null },
          ],
        },
        {
          $set: {
            pendingEmail: null,
            pendingEmailExpiresAt: null,
          },
        },
        { session },
      );
      // Check whether another customer already owns or has requested this email.
      const existingCustomer = await Customer.findOne({
        _id: { $ne: customer._id },
        $or: [{ email: input.email }, { pendingEmail: input.email }],
      }).session(session);

      if (existingCustomer) {
        throw new AppError("This email address is unavailable", 409);
      }

      if (!customer.passwordHash) {
        await consumeCustomerGoogleReauthGrant({
          grantToken: grantToken ?? "",
          customerId,
          customerSessionId,
          reauthPurpose: "change_email",
          session,
        });
      }

      // Ensure the account and password have not changed since reauthentication.

      const customerUpdateFilter = {
        _id: customer._id,
        status: "active" as const,
        emailVerifiedAt: { $ne: null },
        email: customer.email,
        ...(customer.passwordHash
          ? { passwordHash: customer.passwordHash }
          : { passwordHash: null }),
      };

      const updatedCustomer = await Customer.updateOne(
        customerUpdateFilter,

        {
          $set: {
            pendingEmail: input.email,
            pendingEmailExpiresAt: expiresAt,
          },
        },
        { session },
      );

      if (updatedCustomer.matchedCount !== 1) {
        throw new AppError("Your account changed. Please try again.", 409);
      }

      // Replace any previous pending email-change request for this customer.
      await CustomerEmailChange.findOneAndUpdate(
        { customerId: customer._id },
        {
          $set: {
            pendingEmail: input.email,
            tokenHash,
            expiresAt,
            consumedAt: null,
          },
        },
        {
          upsert: true,
          returnDocument: "after",
          runValidators: true,
          session,
        },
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

  // Send verification email to the new address.
  try {
    await sendCustomerEmailChangeVerificationEmail({
      name: customer.name,
      email: input.email,
      token,
    });
  } catch {
    // If email delivery fails, remove this request only if it is still current.
    const cleanupSession = await mongoose.startSession();

    try {
      await cleanupSession.withTransaction(async () => {
        const deletedRequest = await CustomerEmailChange.deleteOne({
          customerId: customer._id,
          tokenHash,
        }).session(cleanupSession);

        if (deletedRequest.deletedCount === 1) {
          await Customer.updateOne(
            {
              _id: customer._id,
              pendingEmail: input.email,
            },
            {
              $set: {
                pendingEmail: null,
                pendingEmailExpiresAt: null,
              },
            },
            { session: cleanupSession },
          );
        }
      });
    } finally {
      await cleanupSession.endSession();
    }

    throw new AppError(
      "Unable to send verification email. Please try again later.",
      503,
    );
  }

  // Notify the old address. Notification failure must not invalidate
  // a successfully created verification request.
  try {
    await sendCustomerEmailChangeNotificationEmail({
      name: customer.name,
      email: customer.email,
      newEmail: input.email,
    });
  } catch {
    // Intentionally ignored: the verification request remains valid.
  }
};
