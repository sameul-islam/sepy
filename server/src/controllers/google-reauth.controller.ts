import type { Request, Response, NextFunction } from "express";

import { env } from "../config/env.js";

import { createGoogleAuthorizationUrl } from "../services/google-oauth.service.js";

import { sendSuccess } from "../utils/apiResponse.js";

import AppError from "../utils/AppError.js";

const GOOGLE_OAUTH_COOKIE = "sepy_google_oauth_binding";

const GOOGLE_OAUTH_TRANSACTION_DURATION_MS = 10 * 60 * 1000;

export const startGoogleReauthentication = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const customerId = res.locals.customerAuth?.customerId;
    const customerSessionId = res.locals.customerAuth?.sessionId;

    if (!customerId || !customerSessionId) {
      throw new AppError("Authentication required", 401);
    }

    const { authorizationUrl, browserBinding } =
      await createGoogleAuthorizationUrl({
        purpose: "reauthentication",
        customerId,
        customerSessionId,
      });

    res.cookie(GOOGLE_OAUTH_COOKIE, browserBinding, {
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/api/v1/auth/customer/google",
      maxAge: GOOGLE_OAUTH_TRANSACTION_DURATION_MS,
    });

    sendSuccess(res, 200, "Google verification started successfully.", {
      authorizationUrl,
    });
  } catch (error) {
    next(error);
  }
};
