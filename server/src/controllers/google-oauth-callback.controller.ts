import type { Request, Response } from "express";

import { env } from "../config/env.js";
import AppError from "../utils/AppError.js";

import Customer from "../models/Customer.js";
import CustomerSession from "../models/CustomerSession.js";
import CustomerIdentity from "../models/CustomerIdentity.js";

import { verifyAndConsumeGoogleOAuthTransaction } from "../services/google-oauth-transaction-verify.service.js";

import { verifyGoogleIdentity } from "../services/google-oauth-identity.service.js";

import { authenticateGoogleCustomer } from "../services/google-customer-auth.service.js";

import { issueGoogleReauthGrant } from "../services/customer-google-reauth-grant.service.js";

import { setCustomerRefreshCookie } from "../utils/customerSession.js";

const GOOGLE_OAUTH_COOKIE = "sepy_google_oauth_binding";

const GOOGLE_OAUTH_COOKIE_PATH = "/api/v1/auth/customer/google";

const GOOGLE_REAUTH_GRANT_COOKIE = "sepy_google_reauth_grant";

const GOOGLE_REAUTH_GRANT_COOKIE_PATH = "/api/v1/auth/customer";

const GOOGLE_REAUTH_GRANT_DURATION_MS = 5 * 60 * 1000;

const clearGoogleOAuthCookie = (res: Response): void => {
  res.clearCookie(GOOGLE_OAUTH_COOKIE, {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    path: GOOGLE_OAUTH_COOKIE_PATH,
  });
};

const clearGoogleReauthGrantCookie = (res: Response): void => {
  res.clearCookie(GOOGLE_REAUTH_GRANT_COOKIE, {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    path: GOOGLE_REAUTH_GRANT_COOKIE_PATH,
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

    // 3. Handle Google re-authentication separately.
    if (transaction.purpose === "reauthentication") {
      const { customerId, customerSessionId } = transaction;

      if (!customerId || !customerSessionId) {
        throw new AppError("Google verification session is invalid", 400);
      }

      const now = new Date();

      // Confirm the original SEPY session is still active.
      const session = await CustomerSession.findOne({
        _id: customerSessionId,
        customerId,
        revokedAt: null,
        expiresAt: { $gt: now },
      });

      if (!session) {
        throw new AppError("Your SEPY session has expired", 401);
      }

      // Confirm the customer account is active and verified.
      const customer = await Customer.findOne({
        _id: customerId,
        status: "active",
        emailVerifiedAt: { $ne: null },
      });

      if (!customer) {
        throw new AppError("Customer account is not available", 403);
      }

      // Confirm this is the Google identity linked to this customer.
      const googleIdentityRecord = await CustomerIdentity.findOne({
        customerId,
        provider: "google",
        providerUserId: googleIdentity.providerUserId,
        emailVerified: true,
      });

      if (!googleIdentityRecord) {
        throw new AppError("Google account does not match", 403);
      }

      // Validate the requested re-authentication purpose.
      const reauthPurpose = transaction.reauthPurpose;

      if (
        reauthPurpose !== "create_password" &&
        reauthPurpose !== "change_email"
      ) {
        throw new AppError("Google verification purpose is invalid", 400);
      }

      // Create a short-lived, one-time, purpose-scoped grant.
      const grantToken = await issueGoogleReauthGrant({
        transactionId: transaction.transactionId,
        customerId,
        customerSessionId,
        reauthPurpose,
      });

      // Store the grant in an HttpOnly cookie.
      res.cookie(GOOGLE_REAUTH_GRANT_COOKIE, grantToken, {
        httpOnly: true,
        secure: env.NODE_ENV === "production",
        sameSite: "lax",
        path: GOOGLE_REAUTH_GRANT_COOKIE_PATH,
        maxAge: GOOGLE_REAUTH_GRANT_DURATION_MS,
      });

      clearGoogleOAuthCookie(res);

      const redirectUrl = new URL("/account", env.CLIENT_URL);

      redirectUrl.searchParams.set("googleReauth", "success");
      redirectUrl.searchParams.set("googleReauthPurpose", reauthPurpose);

      res.redirect(302, redirectUrl.toString());

      return;
    }

    // 4. Preserve the existing normal Google Sign-In flow.
    if (transaction.purpose !== "sign_in") {
      throw new AppError("Google authentication purpose is invalid", 400);
    }

    const authResult = await authenticateGoogleCustomer(googleIdentity);

    // 5. Create SEPY's own HttpOnly refresh cookie.
    setCustomerRefreshCookie(res, authResult.refreshToken);

    // 6. Remove temporary OAuth browser binding.
    clearGoogleOAuthCookie(res);

    // 7. Return to the frontend without exposing tokens in the URL.
    res.redirect(
      302,
      new URL("/auth/google/callback", env.CLIENT_URL).toString(),
    );
  } catch {
    clearGoogleOAuthCookie(res);
    clearGoogleReauthGrantCookie(res);

    res.redirect(
      302,
      new URL("/login?googleAuth=failed", env.CLIENT_URL).toString(),
    );
  }
};
