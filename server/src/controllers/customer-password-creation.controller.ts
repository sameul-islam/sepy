import type { Request, Response, NextFunction } from "express";

import { createCustomerPassword } from "../services/customer-password-creation.service.js";

import { clearCustomerRefreshCookie } from "../utils/customerSession.js";

import { sendSuccess } from "../utils/apiResponse.js";

import AppError from "../utils/AppError.js";

const GOOGLE_REAUTH_GRANT_COOKIE = "sepy_google_reauth_grant";

export const customerCreatePassword = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const customerId = res.locals.customerAuth?.customerId;
    const customerSessionId = res.locals.customerAuth?.sessionId;

    if (!customerId || !customerSessionId) {
      throw new AppError("Authentication required", 401);
    }

    const grantToken = req.cookies?.[GOOGLE_REAUTH_GRANT_COOKIE];

    if (typeof grantToken !== "string") {
      throw new AppError("Google verification is required", 403);
    }

    await createCustomerPassword({
      customerId,
      customerSessionId,
      grantToken,
      newPassword: req.body.newPassword,
    });

    // Password creation revokes all customer sessions.
    clearCustomerRefreshCookie(res);

    res.clearCookie(GOOGLE_REAUTH_GRANT_COOKIE, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/api/v1/auth/customer",
    });

    sendSuccess(
      res,
      200,
      "Password created successfully. Please log in again.",
      null,
    );
  } catch (error) {
    next(error);
  }
};
