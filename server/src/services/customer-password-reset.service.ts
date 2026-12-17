import { createHash, randomBytes } from "node:crypto";

import Customer from "../models/Customer.js";
import CustomerPasswordReset from "../models/CustomerPasswordReset.js";

import { sendCustomerPasswordResetEmail } from "./customer-password-reset-email.service.js";

const TOKEN_EXPIRY_MS = 30 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;

const hashToken = (token: string): string => {
  return createHash("sha256").update(token).digest("hex");
};

const isDuplicateKeyError = (error: unknown): boolean => {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
};

/**
 * Requests a password reset email.
 *
 * Returns silently for unknown, inactive, or rate-limited accounts
 * to avoid exposing whether an email address is registered.
 */
export const requestCustomerPasswordReset = async (
  email: string,
): Promise<void> => {
  const customer = await Customer.findOne({
    email,
    status: "active",
    emailVerifiedAt: { $ne: null },
  }).select("_id name email");

  if (!customer) {
    return;
  }

  const now = new Date();
  const cooldownCutoff = new Date(now.getTime() - RESEND_COOLDOWN_MS);

  const token = randomBytes(32).toString("base64url");
  const tokenHash = hashToken(token);
  const expiresAt = new Date(now.getTime() + TOKEN_EXPIRY_MS);

  try {
    const resetRequest = await CustomerPasswordReset.findOneAndUpdate(
      {
        customerId: customer._id,
        $or: [
          { lastSentAt: { $lte: cooldownCutoff } },
          { consumedAt: { $ne: null } },
          { expiresAt: { $lte: now } },
        ],
      },
      {
        $set: {
          tokenHash,
          expiresAt,
          consumedAt: null,
          lastSentAt: now,
        },
      },
      {
        upsert: true,
        returnDocument: "after",
        runValidators: true,
        setDefaultsOnInsert: true,
      },
    );

    if (!resetRequest) {
      return;
    }
  } catch (error) {
    // A duplicate key can occur when another request creates or
    // updates the reset record concurrently, or during cooldown.
    if (isDuplicateKeyError(error)) {
      return;
    }

    throw error;
  }

  try {
    await sendCustomerPasswordResetEmail({
      name: customer.name,
      email: customer.email,
      token,
    });
  } catch {
    // Invalidate only this request's token. Do not accidentally
    // delete a newer token created by another request.
    await CustomerPasswordReset.deleteOne({
      customerId: customer._id,
      tokenHash,
    }).catch(() => undefined);

    // Do not expose email delivery failures or account existence.
    // The controller will return the same generic response.
  }
};
