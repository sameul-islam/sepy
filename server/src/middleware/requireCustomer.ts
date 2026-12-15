import { Types } from "mongoose";
import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

import Customer from "../models/Customer.js";
import CustomerSession from "../models/CustomerSession.js";

import { verifyCustomerAccessToken } from "../utils/customerAccessToken.js";
import AppError from "../utils/AppError.js";

const requireCustomer = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const authorization = req.headers.authorization;

    const [scheme, token, ...extra] = authorization?.split(" ") ?? [];

    if (scheme?.toLowerCase() !== "bearer" || !token || extra.length > 0) {
      throw new AppError("Authentication required", 401);
    }

    const payload = verifyCustomerAccessToken(token);

    if (payload.role !== "customer" || typeof payload.sub !== "string") {
      throw new AppError("Access denied", 403);
    }

    if (
      typeof payload.sid !== "string" ||
      !Types.ObjectId.isValid(payload.sid)
    ) {
      throw new AppError("Invalid or expired access token", 401);
    }

    const session = await CustomerSession.findOne({
      _id: payload.sid,
      customerId: payload.sub,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    }).select("_id");

    if (!session) {
      throw new AppError("Invalid or expired access token", 401);
    }

    const customer = await Customer.findById(payload.sub).select("_id status");

    if (!customer || customer.status !== "active") {
      // A suspended customer's active sessions must not survive
      // account reactivation.
      if (customer?.status === "suspended") {
        const now = new Date();

        await CustomerSession.updateMany(
          {
            customerId: customer._id,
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
      }

      throw new AppError("Access denied", 403);
    }

    res.locals.customerAuth = {
      customerId: customer._id.toString(),
      sessionId: session._id.toString(),
    };

    next();
  } catch (error) {
    if (error instanceof AppError) {
      next(error);
      return;
    }

    if (error instanceof jwt.JsonWebTokenError) {
      next(new AppError("Invalid or expired access token", 401));
      return;
    }

    next(error);
  }
};

export default requireCustomer;
