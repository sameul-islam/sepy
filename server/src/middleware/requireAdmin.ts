import { Types } from "mongoose";
import type { Request, Response, NextFunction } from "express";
import jwt, { type JwtPayload } from "jsonwebtoken";
import { env } from "../config/env.js";
import User from "../models/User.js";
import AppError from "../utils/AppError.js";
import AdminSession from "../models/AdminSession.js";

const requireAdmin = async (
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

    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET, {
      issuer: "sepy-api",
      audience: "sepy-admin",
      algorithms: ["HS256"],
    }) as JwtPayload;

    if (payload.role !== "admin" || typeof payload.sub !== "string") {
      throw new AppError("Access denied", 403);
    }

    // Validate the session ID from the access token.
    if (
      typeof payload.sid !== "string" ||
      !Types.ObjectId.isValid(payload.sid)
    ) {
      throw new AppError("Invalid or expired access token", 401);
    }

    // Verify that the admin session is still active.
    const session = await AdminSession.findOne({
      _id: payload.sid,
      adminId: payload.sub,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    }).select("_id");

    if (!session) {
      throw new AppError("Invalid or expired access token", 401);
    }

    const admin = await User.findOne({
      _id: payload.sub,
      role: "admin",
      isActive: true,
    }).select("_id");

    if (!admin) {
      throw new AppError("Access denied", 403);
    }

    // Store the verified admin ID for downstream controllers.
    res.locals.adminId = admin._id.toString();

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

export default requireAdmin;
