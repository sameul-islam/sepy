import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";

import Customer from "../models/Customer.js";
import CustomerSession from "../models/CustomerSession.js";

import type { CustomerLoginInput } from "../schemas/customer-auth.schema.js";

import AppError from "../utils/AppError.js";

import {
  createCustomerRefreshToken,
  hashCustomerRefreshToken,
  CUSTOMER_SESSION_DURATION_MS,
} from "../utils/customerSession.js";

import {
  createCustomerAccessToken,
  CUSTOMER_ACCESS_TOKEN_DURATION_SECONDS,
} from "../utils/customerAccessToken.js";

const BCRYPT_SALT_ROUNDS = 12;

const DUMMY_PASSWORD_HASH = bcrypt.hashSync(
  randomBytes(32).toString("hex"),
  BCRYPT_SALT_ROUNDS,
);

interface CustomerLoginResult {
  accessToken: string;
  tokenType: "Bearer";
  expiresIn: number;
  refreshToken: string;
  customer: {
    id: string;
    name: string;
    email: string;
  };
}

export const loginCustomer = async (
  input: CustomerLoginInput,
): Promise<CustomerLoginResult> => {
  const customer = await Customer.findOne({
    email: input.email,
  }).select("+passwordHash");

  if (!customer) {
    await bcrypt.compare(input.password, DUMMY_PASSWORD_HASH);

    throw new AppError("Invalid email or password", 401);
  }

  const passwordMatches = await bcrypt.compare(
    input.password,
    customer.passwordHash,
  );

  if (!passwordMatches || customer.status !== "active") {
    throw new AppError("Invalid email or password", 401);
  }

  const now = new Date();

  const refreshToken = createCustomerRefreshToken();

  const sessionExpiresAt = new Date(
    now.getTime() + CUSTOMER_SESSION_DURATION_MS,
  );

  const updatedCustomer = await Customer.findOneAndUpdate(
    {
      _id: customer._id,
      status: "active",
    },
    {
      $set: {
        lastLoginAt: now,
      },
    },
    {
      new: true,
    },
  ).select("_id name email");

  if (!updatedCustomer) {
    throw new AppError("Invalid email or password", 401);
  }

  const session = await CustomerSession.create({
    customerId: updatedCustomer._id,
    refreshTokenHash: hashCustomerRefreshToken(refreshToken),
    expiresAt: sessionExpiresAt,
    lastUsedAt: now,
  });

  const accessToken = createCustomerAccessToken({
    customerId: updatedCustomer._id.toString(),
    sessionId: session._id.toString(),
  });

  return {
    accessToken,
    tokenType: "Bearer",
    expiresIn: CUSTOMER_ACCESS_TOKEN_DURATION_SECONDS,
    refreshToken,
    customer: {
      id: updatedCustomer._id.toString(),
      name: updatedCustomer.name,
      email: updatedCustomer.email,
    },
  };
};
