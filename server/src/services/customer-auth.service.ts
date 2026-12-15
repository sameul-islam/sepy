import bcrypt from "bcryptjs";
import Customer from "../models/Customer.js";
import AppError from "../utils/AppError.js";
import type { CustomerRegisterInput } from "../schemas/customer-auth.schema.js";
import { createCustomerEmailVerificationToken } from "./customer-email-verification.service.js";
import { sendCustomerVerificationEmail } from "./customer-email.service.js";

const BCRYPT_SALT_ROUNDS = 12;

const isDuplicateKeyError = (error: unknown): boolean => {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
};

export const registerCustomer = async (
  input: CustomerRegisterInput,
): Promise<void> => {
  const passwordHash = await bcrypt.hash(input.password, BCRYPT_SALT_ROUNDS);

  let customer;

  try {
    customer = await Customer.create({
      name: input.name,
      email: input.email,
      passwordHash,
      status: "pending_verification",
      verificationEmailLastSentAt: new Date(),
    });
  } catch (error) {
    // Do not reveal whether an email address is already registered.
    if (isDuplicateKeyError(error)) {
      return;
    }

    throw error;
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
  } catch {
    // Keep the pending account so the customer can request
    // another verification email later.
    throw new AppError(
      "Unable to send the verification email. Please try again later.",
      503,
    );
  }
};
