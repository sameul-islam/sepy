import type { Request, Response } from "express";

import { env } from "../config/env.js";
import { createGoogleAuthorizationUrl } from "../services/google-oauth.service.js";

const GOOGLE_OAUTH_COOKIE = "sepy_google_oauth_binding";

const GOOGLE_OAUTH_TRANSACTION_DURATION_MS = 10 * 60 * 1000;

export const startGoogleOAuth = async (
  _req: Request,
  res: Response,
): Promise<void> => {
  const { authorizationUrl, browserBinding } =
    await createGoogleAuthorizationUrl();

  res.cookie(GOOGLE_OAUTH_COOKIE, browserBinding, {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/v1/auth/customer/google",
    maxAge: GOOGLE_OAUTH_TRANSACTION_DURATION_MS,
  });

  res.redirect(302, authorizationUrl);
};
