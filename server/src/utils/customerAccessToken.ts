import jwt, { type JwtPayload } from "jsonwebtoken";

import { env } from "../config/env.js";

export const CUSTOMER_ACCESS_TOKEN_DURATION_SECONDS = 15 * 60;

const JWT_ISSUER = "sepy-api";
const JWT_AUDIENCE = "sepy-customer";

interface CreateCustomerAccessTokenInput {
  customerId: string;
  sessionId: string;
}

export const createCustomerAccessToken = ({
  customerId,
  sessionId,
}: CreateCustomerAccessTokenInput): string => {
  return jwt.sign(
    {
      role: "customer",
      sid: sessionId,
    },
    env.CUSTOMER_JWT_ACCESS_SECRET,
    {
      subject: customerId,
      expiresIn: "15m",
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      algorithm: "HS256",
    },
  );
};

export const verifyCustomerAccessToken = (token: string): JwtPayload => {
  const payload = jwt.verify(token, env.CUSTOMER_JWT_ACCESS_SECRET, {
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
    algorithms: ["HS256"],
  });

  if (typeof payload === "string") {
    throw new Error("Invalid customer access token");
  }

  return payload;
};
