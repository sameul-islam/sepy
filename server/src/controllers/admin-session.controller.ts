import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import AdminSession from "../models/AdminSession.js";
import { env } from "../config/env.js";
import AppError from "../utils/AppError.js";
import { sendSuccess } from "../utils/apiResponse.js";
import {
  ADMIN_REFRESH_COOKIE,
  ADMIN_SESSION_DURATION_MS,
  createRefreshToken,
  hashRefreshToken,
  encryptRefreshToken,
  decryptRefreshToken,
  verifyRefreshOperationProof,
  setRefreshCookie,
  clearRefreshCookie,
} from "../utils/adminSession.js";

const ADMIN_REFRESH_RECOVERY_WINDOW_MS = 30_000;

// randomBytes(64).toString("base64url") produces 86 characters.
const isValidRefreshToken = (token: string): boolean =>
  /^[A-Za-z0-9_-]{86}$/.test(token);

const sendRefreshSuccess = (
  res: Response,
  admin: {
    _id: { toString: () => string };
    email: string;
    role: string;
  },
  sessionId: string,
  refreshToken: string,
): void => {
  const accessToken = jwt.sign(
    {
      role: "admin",
      sid: sessionId,
    },
    env.JWT_ACCESS_SECRET,
    {
      subject: admin._id.toString(),
      expiresIn: "15m",
      issuer: "sepy-api",
      audience: "sepy-admin",
    },
  );

  setRefreshCookie(res, refreshToken);

  sendSuccess(res, 200, "Admin session refreshed successfully", {
    accessToken,
    tokenType: "Bearer",
    expiresIn: 900,
    admin: {
      id: admin._id.toString(),
      email: admin.email,
      role: admin.role,
    },
  });
};

export const refreshAdminSession = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const currentRefreshToken = req.cookies?.[ADMIN_REFRESH_COOKIE] as
      | string
      | undefined;

    if (!currentRefreshToken || !isValidRefreshToken(currentRefreshToken)) {
      throw new AppError("Invalid or expired session", 401);
    }

    // The BFF must prove that it is authorized to perform this
    // refresh operation using the shared-secret HMAC proof.
    const operationProof = req.get("X-SEPY-Refresh-Operation");

    if (
      !operationProof ||
      !verifyRefreshOperationProof(currentRefreshToken, operationProof)
    ) {
      throw new AppError("Invalid or expired session", 401);
    }

    const currentTokenHash = hashRefreshToken(currentRefreshToken);
    const now = new Date();

    // First, try the normal current-token rotation path.
    const session = await AdminSession.findOne({
      refreshTokenHash: currentTokenHash,
      revokedAt: null,
      expiresAt: { $gt: now },
    });

    if (session) {
      const admin = await User.findOne({
        _id: session.adminId,
        role: "admin",
        isActive: true,
      });

      if (!admin) {
        throw new AppError("Invalid or expired session", 401);
      }

      const nextRefreshToken = createRefreshToken();
      const nextRefreshTokenHash = hashRefreshToken(nextRefreshToken);
      const encryptedSuccessor = encryptRefreshToken(nextRefreshToken);

      const nextExpiresAt = new Date(now.getTime() + ADMIN_SESSION_DURATION_MS);

      const retryUntil = new Date(
        now.getTime() + ADMIN_REFRESH_RECOVERY_WINDOW_MS,
      );

      // Atomic rotation: only one request using this current token
      // can successfully change the session.
      const updatedSession = await AdminSession.findOneAndUpdate(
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
          admin,
          session._id.toString(),
          nextRefreshToken,
        );
        return;
      }
    }

    // Normal rotation did not succeed. This may be a concurrent
    // request or a retry after the previous response was lost.
    // Recover only the exact successor created by the first request.
    const recoverySession = await AdminSession.findOne({
      previousRefreshTokenHash: currentTokenHash,
      refreshRetryUntil: { $gt: now },
      revokedAt: null,
      expiresAt: { $gt: now },
    }).select("+encryptedSuccessorRefreshToken");

    if (!recoverySession || !recoverySession.encryptedSuccessorRefreshToken) {
      throw new AppError("Invalid or expired session", 401);
    }

    const admin = await User.findOne({
      _id: recoverySession.adminId,
      role: "admin",
      isActive: true,
    });

    if (!admin) {
      throw new AppError("Invalid or expired session", 401);
    }

    let recoveredRefreshToken: string;

    try {
      recoveredRefreshToken = decryptRefreshToken(
        recoverySession.encryptedSuccessorRefreshToken,
      );
    } catch {
      // Do not expose encryption or database details to the client.
      throw new AppError("Invalid or expired session", 401);
    }

    // Recovery does not rotate again, extend expiry, or extend
    // the retry deadline. It returns the same successor token.
    sendRefreshSuccess(
      res,
      admin,
      recoverySession._id.toString(),
      recoveredRefreshToken,
    );
  } catch (error) {
    next(error);
  }
};

export const logoutAdmin = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const refreshToken = req.cookies?.[ADMIN_REFRESH_COOKIE] as
      | string
      | undefined;

    if (refreshToken && isValidRefreshToken(refreshToken)) {
      const refreshTokenHash = hashRefreshToken(refreshToken);
      const now = new Date();

      await AdminSession.updateOne(
        {
          revokedAt: null,
          $or: [
            // Logout using the current refresh token.
            {
              refreshTokenHash,
            },

            // Also allow logout using the previous token,
            // but only during its bounded recovery window.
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
    }

    clearRefreshCookie(res);

    sendSuccess(res, 200, "Admin logged out successfully", null);
  } catch (error) {
    next(error);
  }
};
