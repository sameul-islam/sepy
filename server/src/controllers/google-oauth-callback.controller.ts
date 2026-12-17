import type { Request, Response } from "express";

import { env } from "../config/env.js";
import AppError from "../utils/AppError.js";

import { verifyAndConsumeGoogleOAuthTransaction } from "../services/google-oauth-transaction-verify.service.js";

import { verifyGoogleIdentity } from "../services/google-oauth-identity.service.js";

import { authenticateGoogleCustomer } from "../services/google-customer-auth.service.js";

import { setCustomerRefreshCookie } from "../utils/customerSession.js";

const GOOGLE_OAUTH_COOKIE = "sepy_google_oauth_binding";

const GOOGLE_OAUTH_COOKIE_PATH = "/api/v1/auth/customer/google";

const clearGoogleOAuthCookie = (res: Response): void => {
  res.clearCookie(GOOGLE_OAUTH_COOKIE, {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    path: GOOGLE_OAUTH_COOKIE_PATH,
  });
};

export const googleOAuthCallback = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const code = typeof req.query.code === "string" ? req.query.code : "";

    const state = typeof req.query.state === "string" ? req.query.state : "";

    const browserBinding = req.cookies?.[GOOGLE_OAUTH_COOKIE];

    if (
      req.query.error ||
      !code ||
      !state ||
      typeof browserBinding !== "string"
    ) {
      throw new AppError("Google authentication could not be completed", 400);
    }

    // 1. Verify and consume the OAuth transaction.
    const transaction = await verifyAndConsumeGoogleOAuthTransaction({
      state,
      browserBinding,
    });

    // 2. Verify Google's identity and nonce.
    const googleIdentity = await verifyGoogleIdentity({
      code,
      codeVerifier: transaction.codeVerifier,
      nonceHash: transaction.nonceHash,
    });

    // 3. Authenticate or create the SEPY customer.
    const authResult = await authenticateGoogleCustomer(googleIdentity);

    // 4. Create SEPY's own HttpOnly refresh cookie.
    setCustomerRefreshCookie(res, authResult.refreshToken);

    // 5. Remove temporary OAuth browser binding.
    clearGoogleOAuthCookie(res);

    // 6. Return to the frontend without exposing tokens in the URL.
    res.redirect(
      302,
      new URL("/auth/google/callback", env.CLIENT_URL).toString(),
    );
  } catch {
    clearGoogleOAuthCookie(res);

    res.redirect(
      302,
      new URL("/login?googleAuth=failed", env.CLIENT_URL).toString(),
    );
  }
};
