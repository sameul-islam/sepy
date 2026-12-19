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
  let isReauthentication = false;
  let callbackReauthPurpose: "create_password" | "change_email" | null = null;

  try {
    const code = typeof req.query.code === "string" ? req.query.code : "";
    const state = typeof req.query.state === "string" ? req.query.state : "";
    const browserBinding = req.cookies?.[GOOGLE_OAUTH_COOKIE];

    if (!state || typeof browserBinding !== "string") {
      throw new AppError("Google authentication session is invalid", 400);
    }

    // Verify and consume the OAuth transaction first.
    // This also lets us identify the intended flow when Google returns an error.
    const transaction = await verifyAndConsumeGoogleOAuthTransaction({
      state,
      browserBinding,
    });

    if (transaction.purpose === "reauthentication") {
      isReauthentication = true;

      if (
        transaction.reauthPurpose === "create_password" ||
        transaction.reauthPurpose === "change_email"
      ) {
        callbackReauthPurpose = transaction.reauthPurpose;
      }
    }

    if (req.query.error || !code) {
      throw new AppError("Google authentication could not be completed", 400);
    }

    const googleIdentity = await verifyGoogleIdentity({
      code,
      codeVerifier: transaction.codeVerifier,
      nonceHash: transaction.nonceHash,
    });

    if (transaction.purpose === "reauthentication") {
      const { customerId, customerSessionId } = transaction;

      if (!customerId || !customerSessionId) {
        throw new AppError("Google verification session is invalid", 400);
      }

      const now = new Date();

      const session = await CustomerSession.findOne({
        _id: customerSessionId,
        customerId,
        revokedAt: null,
        expiresAt: { $gt: now },
      });

      if (!session) {
        throw new AppError("Your SEPY session has expired", 401);
      }

      const customer = await Customer.findOne({
        _id: customerId,
        status: "active",
        emailVerifiedAt: { $ne: null },
      });

      if (!customer) {
        throw new AppError("Customer account is not available", 403);
      }

      const googleIdentityRecord = await CustomerIdentity.findOne({
        customerId,
        provider: "google",
        providerUserId: googleIdentity.providerUserId,
        emailVerified: true,
      });

      if (!googleIdentityRecord) {
        throw new AppError("Google account does not match", 403);
      }

      const reauthPurpose = callbackReauthPurpose;

      if (!reauthPurpose) {
        throw new AppError("Google verification purpose is invalid", 400);
      }

      const grantToken = await issueGoogleReauthGrant({
        transactionId: transaction.transactionId,
        customerId,
        customerSessionId,
        reauthPurpose,
      });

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

    if (transaction.purpose !== "sign_in") {
      throw new AppError("Google authentication purpose is invalid", 400);
    }

    const authResult = await authenticateGoogleCustomer(googleIdentity);

    setCustomerRefreshCookie(res, authResult.refreshToken);
    clearGoogleOAuthCookie(res);

    res.redirect(
      302,
      new URL("/auth/google/callback", env.CLIENT_URL).toString(),
    );
  } catch {
    clearGoogleOAuthCookie(res);
    clearGoogleReauthGrantCookie(res);

    if (isReauthentication && callbackReauthPurpose) {
      const redirectUrl = new URL("/account", env.CLIENT_URL);
      redirectUrl.searchParams.set("googleReauth", "failed");
      redirectUrl.searchParams.set(
        "googleReauthPurpose",
        callbackReauthPurpose,
      );

      res.redirect(302, redirectUrl.toString());
      return;
    }

    res.redirect(
      302,
      new URL("/login?googleAuth=failed", env.CLIENT_URL).toString(),
    );
  }
};
