import type { ClientSession } from "mongoose";
import { Types } from "mongoose";

import CustomerSession from "../models/CustomerSession.js";

import {
  createCustomerRefreshToken,
  hashCustomerRefreshToken,
  CUSTOMER_SESSION_DURATION_MS,
} from "../utils/customerSession.js";

import {
  createCustomerAccessToken,
  CUSTOMER_ACCESS_TOKEN_DURATION_SECONDS,
} from "../utils/customerAccessToken.js";

interface CustomerSessionAuthInput {
  customer: {
    _id: Types.ObjectId;
    name: string;
    email: string;
  };
  mongoSession?: ClientSession;
}

export interface CustomerSessionAuthResult {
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

export const createCustomerSessionAuth = async ({
  customer,
  mongoSession,
}: CustomerSessionAuthInput): Promise<CustomerSessionAuthResult> => {
  const now = new Date();

  const refreshToken = createCustomerRefreshToken();

  const sessionExpiresAt = new Date(
    now.getTime() + CUSTOMER_SESSION_DURATION_MS,
  );

  const [customerSession] = await CustomerSession.create(
    [
      {
        customerId: customer._id,
        refreshTokenHash: hashCustomerRefreshToken(refreshToken),
        expiresAt: sessionExpiresAt,
        lastUsedAt: now,
      },
    ],
    mongoSession ? { session: mongoSession } : {},
  );

  if (!customerSession) {
    throw new Error("Unable to create customer session");
  }

  const accessToken = createCustomerAccessToken({
    customerId: customer._id.toString(),
    sessionId: customerSession._id.toString(),
  });

  return {
    accessToken,
    tokenType: "Bearer",
    expiresIn: CUSTOMER_ACCESS_TOKEN_DURATION_SECONDS,
    refreshToken,
    customer: {
      id: customer._id.toString(),
      name: customer.name,
      email: customer.email,
    },
  };
};
