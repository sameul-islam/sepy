import { Types } from "mongoose";
import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

import Customer from "../models/Customer.js";
import CustomerSession from "../models/CustomerSession.js";

import AppError from "../utils/AppError.js";
import { sendSuccess } from "../utils/apiResponse.js";

import {
  CUSTOMER_REFRESH_COOKIE,
  CUSTOMER_SESSION_DURATION_MS,
  hashCustomerRefreshToken,
  createCustomerRefreshToken,
  encryptCustomerRefreshToken,
  decryptCustomerRefreshToken,
  setCustomerRefreshCookie,
  clearCustomerRefreshCookie,
} from "../utils/customerSession.js";

import {
  createCustomerAccessToken,
  CUSTOMER_ACCESS_TOKEN_DURATION_SECONDS,
  verifyCustomerAccessToken,
} from "../utils/customerAccessToken.js";

const CUSTOMER_REFRESH_RECOVERY_WINDOW_MS = 30_000;

// randomBytes(64).toString("base64url") produces 86 characters.
const isValidRefreshToken = (token: string): boolean =>
  /^[A-Za-z0-9_-]{86}$/.test(token);

const revokeCustomerSessions = async (
  customerId: Types.ObjectId,
  now: Date,
): Promise<void> => {
  await CustomerSession.updateMany(
    {
      customerId,
      revokedAt: null,
      expiresAt: { $gt: now },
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
  );
};

const sendRefreshSuccess = (
  res: Response,
  customer: {
    _id: { toString: () => string };
    name: string;
    email: string;
  },
  sessionId: string,
  refreshToken: string,
): void => {
  const accessToken = createCustomerAccessToken({
    customerId: customer._id.toString(),
    sessionId,
  });

  setCustomerRefreshCookie(res, refreshToken);

  sendSuccess(res, 200, "Customer session refreshed successfully", {
    accessToken,
    tokenType: "Bearer",
    expiresIn: CUSTOMER_ACCESS_TOKEN_DURATION_SECONDS,
    customer: {
      id: customer._id.toString(),
      name: customer.name,
      email: customer.email,
    },
  });
};

export const refreshCustomerSession = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const currentRefreshToken = req.cookies?.[CUSTOMER_REFRESH_COOKIE] as
      | string
      | undefined;

    if (!currentRefreshToken || !isValidRefreshToken(currentRefreshToken)) {
      throw new AppError("Invalid or expired session", 401);
    }

    const currentTokenHash = hashCustomerRefreshToken(currentRefreshToken);

    const now = new Date();

    // First, try the normal current-token rotation path.
    const session = await CustomerSession.findOne({
      refreshTokenHash: currentTokenHash,
      revokedAt: null,
      expiresAt: { $gt: now },
    });

    if (session) {
      const customer = await Customer.findById(session.customerId).select(
        "_id status name email",
      );

      if (!customer || customer.status !== "active") {
        if (customer?.status === "suspended") {
          await revokeCustomerSessions(customer._id, now);
        }

        throw new AppError("Invalid or expired session", 401);
      }

      const nextRefreshToken = createCustomerRefreshToken();

      const nextRefreshTokenHash = hashCustomerRefreshToken(nextRefreshToken);

      const encryptedSuccessor = encryptCustomerRefreshToken(nextRefreshToken);

      const nextExpiresAt = new Date(
        now.getTime() + CUSTOMER_SESSION_DURATION_MS,
      );

      const retryUntil = new Date(
        now.getTime() + CUSTOMER_REFRESH_RECOVERY_WINDOW_MS,
      );

      // Atomic rotation: only one request can rotate this token.
      const updatedSession = await CustomerSession.findOneAndUpdate(
        {
          _id: session._id,
          refreshTokenHash: currentTokenHash,
          revokedAt: null,
          expiresAt: { $gt: now },
        },
        {
          $set: {
            refreshTokenHash: nextRefreshTokenHash,
            previousRefreshTokenHash: currentTokenHash,
            encryptedSuccessorRefreshToken: encryptedSuccessor,
            refreshTokenRotatedAt: now,
            refreshRetryUntil: retryUntil,
            lastUsedAt: now,
            expiresAt: nextExpiresAt,
          },
        },
        {
          returnDocument: "after",
          runValidators: true,
        },
      );

      if (updatedSession) {
        sendRefreshSuccess(
          res,
          customer,
          session._id.toString(),
          nextRefreshToken,
        );

        return;
      }
    }

    // Recovery path for concurrent requests or lost responses.
    const recoverySession = await CustomerSession.findOne({
      previousRefreshTokenHash: currentTokenHash,
      refreshRetryUntil: { $gt: now },
      revokedAt: null,
      expiresAt: { $gt: now },
    }).select("+encryptedSuccessorRefreshToken");

    if (!recoverySession || !recoverySession.encryptedSuccessorRefreshToken) {
      // Detect reuse of a previously rotated refresh token.
      // A previous token outside the recovery window is no longer valid.
      await CustomerSession.updateOne(
        {
          previousRefreshTokenHash: currentTokenHash,
          revokedAt: null,
          expiresAt: { $gt: now },
          refreshRetryUntil: { $lte: now },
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
      );

      throw new AppError("Invalid or expired session", 401);
    }

    const customer = await Customer.findById(recoverySession.customerId).select(
      "_id status name email",
    );

    if (!customer || customer.status !== "active") {
      if (customer?.status === "suspended") {
        await revokeCustomerSessions(customer._id, now);
      }

      throw new AppError("Invalid or expired session", 401);
    }

    let recoveredRefreshToken: string;

    try {
      recoveredRefreshToken = decryptCustomerRefreshToken(
        recoverySession.encryptedSuccessorRefreshToken,
      );

      if (!isValidRefreshToken(recoveredRefreshToken)) {
        throw new Error("Invalid recovered refresh token");
      }
    } catch {
      throw new AppError("Invalid or expired session", 401);
    }

    // Recovery does not rotate again or extend session expiry.
    sendRefreshSuccess(
      res,
      customer,
      recoverySession._id.toString(),
      recoveredRefreshToken,
    );
  } catch (error) {
    next(error);
  }
};

export const logoutCustomer = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const now = new Date();

    let sessionRevoked = false;

    // 1. Try revoking the session using the refresh token.
    const refreshToken = req.cookies?.[CUSTOMER_REFRESH_COOKIE] as
      | string
      | undefined;

    if (refreshToken && isValidRefreshToken(refreshToken)) {
      const refreshTokenHash = hashCustomerRefreshToken(refreshToken);

      const result = await CustomerSession.updateOne(
        {
          revokedAt: null,
          expiresAt: { $gt: now },
          $or: [
            {
              refreshTokenHash,
            },
            {
              previousRefreshTokenHash: refreshTokenHash,
              refreshRetryUntil: { $gt: now },
            },
          ],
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
      );

      sessionRevoked = result.matchedCount > 0;
    }

    // 2. If refresh-token revocation did not work,
    // try using the access token.
    if (!sessionRevoked) {
      const authorization = req.headers.authorization;

      const [scheme, token, ...extra] = authorization?.split(" ") ?? [];

      if (scheme?.toLowerCase() === "bearer" && token && extra.length === 0) {
        try {
          const payload = verifyCustomerAccessToken(token);

          const { sub, sid, role } = payload;

          if (
            role === "customer" &&
            typeof sub === "string" &&
            typeof sid === "string" &&
            Types.ObjectId.isValid(sub) &&
            Types.ObjectId.isValid(sid)
          ) {
            const result = await CustomerSession.updateOne(
              {
                _id: sid,
                customerId: sub,
                revokedAt: null,
                expiresAt: { $gt: now },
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
            );

            sessionRevoked = result.matchedCount > 0;
          }
        } catch (error) {
          // Invalid or expired access tokens cannot revoke a session.
          if (
            !(error instanceof jwt.JsonWebTokenError) &&
            !(error instanceof jwt.TokenExpiredError)
          ) {
            throw error;
          }
        }
      }
    }

    // 3. Always clear the customer refresh cookie.
    clearCustomerRefreshCookie(res);

    // Logout remains idempotent.
    sendSuccess(res, 200, "Customer logged out successfully", {
      sessionRevoked,
    });
  } catch (error) {
    next(error);
  }
};
