import mongoose from "mongoose";

import Customer from "../models/Customer.js";
import CustomerIdentity from "../models/CustomerIdentity.js";

import AppError from "../utils/AppError.js";

import {
  createCustomerSessionAuth,
  type CustomerSessionAuthResult,
} from "./customer-session-auth.service.js";

interface GoogleCustomerAuthInput {
  providerUserId: string;
  email: string;
  name: string;
  emailVerified: boolean;
}

export const authenticateGoogleCustomer = async (
  input: GoogleCustomerAuthInput,
): Promise<CustomerSessionAuthResult> => {
  if (!input.emailVerified) {
    throw new AppError("Google email must be verified", 401);
  }

  const session = await mongoose.startSession();

  let authResult: CustomerSessionAuthResult | null = null;

  try {
    await session.withTransaction(async () => {
      const now = new Date();

      // 1. Check whether this Google identity already exists.
      const existingIdentity = await CustomerIdentity.findOne({
        provider: "google",
        providerUserId: input.providerUserId,
      }).session(session);

      if (existingIdentity) {
        const customer = await Customer.findOne({
          _id: existingIdentity.customerId,
          status: "active",
          emailVerifiedAt: { $ne: null },
        }).session(session);

        if (!customer) {
          throw new AppError("Customer account is unavailable", 403);
        }

        existingIdentity.email = input.email;
        existingIdentity.emailVerified = true;

        await existingIdentity.save({ session });

        customer.lastLoginAt = now;

        await customer.save({ session });

        authResult = await createCustomerSessionAuth({
          customer,
          mongoSession: session,
        });

        return;
      }

      // 2. Check whether the Google email already belongs to a customer.
      let customer = await Customer.findOne({
        email: input.email,
      }).session(session);

      if (customer) {
        if (customer.status === "suspended") {
          throw new AppError("Customer account is unavailable", 403);
        }

        if (customer.status !== "active" || !customer.emailVerifiedAt) {
          throw new AppError(
            "Please verify your existing SEPY account email before using Google sign-in.",
            403,
          );
        }
      } else {
        // 3. Create a new Google-only customer.
        const [newCustomer] = await Customer.create(
          [
            {
              name: input.name,
              email: input.email,
              status: "active",
              emailVerifiedAt: now,
              lastLoginAt: now,
            },
          ],
          { session },
        );

        if (!newCustomer) {
          throw new Error("Unable to create Google customer account");
        }

        customer = newCustomer;
      }

      // 4. Link or safely replace the customer's Google identity.
      const customerGoogleIdentity = await CustomerIdentity.findOne({
        customerId: customer._id,
        provider: "google",
      }).session(session);

      if (customerGoogleIdentity) {
        // Google identity replacement must be explicitly authorized
        // by a successfully verified customer email change.
        if (!customer.googleIdentityReplacementAllowed) {
          throw new AppError(
            "Google identity replacement is not authorized for this account",
            403,
          );
        }

        // Replace the old Google identity with the new verified identity.
        customerGoogleIdentity.providerUserId = input.providerUserId;
        customerGoogleIdentity.email = input.email;
        customerGoogleIdentity.emailVerified = true;

        await customerGoogleIdentity.save({ session });

        // Consume the one-time replacement authorization.
        customer.googleIdentityReplacementAllowed = false;
      } else {
        // No previous Google identity exists for this customer.
        await CustomerIdentity.create(
          [ 
            {
              customerId: customer._id,
              provider: "google",
              providerUserId: input.providerUserId,
              email: input.email,
              emailVerified: true,
            },
          ],
          { session },
        );
      }

      // 5. Update login timestamp.
      customer.lastLoginAt = now;

      await customer.save({ session });

      // 6. Create SEPY's own customer session.
      authResult = await createCustomerSessionAuth({
        customer,
        mongoSession: session,
      });
    });

    if (!authResult) {
      throw new Error("Unable to complete Google customer authentication");
    }

    return authResult;
  } finally {
    await session.endSession();
  }
};
