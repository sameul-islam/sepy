import Customer from "../models/Customer.js";
import AppError from "../utils/AppError.js";

import { createCustomerEmailVerificationToken } from "./customer-email-verification.service.js";
import { sendCustomerVerificationEmail } from "./customer-email.service.js";

const RESEND_COOLDOWN_MS = 60 * 1000;

export const resendCustomerVerificationEmail = async (
  email: string,
): Promise<void> => {
  const now = new Date();

  const cooldownThreshold = new Date(now.getTime() - RESEND_COOLDOWN_MS);

  // Atomically reserve the resend window.
  // This prevents simultaneous requests from sending multiple emails.
  const customer = await Customer.findOneAndUpdate(
    {
      email,
      status: "pending_verification",
      $or: [
        { verificationEmailLastSentAt: null },
        {
          verificationEmailLastSentAt: {
            $lte: cooldownThreshold,
          },
        },
      ],
    },
    {
      $set: {
        verificationEmailLastSentAt: now,
      },
    },
    {
      new: true,
    },
  );

  // Do not reveal whether the account exists or is eligible.
  if (!customer) {
    return;
  }

  const { token } = await createCustomerEmailVerificationToken(
    customer._id.toString(),
  );

  try {
    await sendCustomerVerificationEmail({
      name: customer.name,
      email: customer.email,
      token,
    });
  } catch (error) {
    console.error("[Customer Email] SMTP Error:", {
      name: error instanceof Error ? error.name : "Unknown",
      message: error instanceof Error ? error.message : String(error),
      code:
        typeof error === "object" && error !== null && "code" in error
          ? error.code
          : undefined,
    });

    throw new AppError(
      "Unable to send the verification email. Please try again later.",
      503,
    );
  }
};
