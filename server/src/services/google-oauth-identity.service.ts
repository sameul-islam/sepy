import { timingSafeEqual } from "node:crypto";

import AppError from "../utils/AppError.js";
import { hashGoogleOAuthValue } from "../utils/googleOAuthCrypto.js";
import { googleOAuthClient } from "./google-oauth.service.js";

interface VerifyGoogleIdentityInput {
  code: string;
  codeVerifier: string;
  nonceHash: string;
}

export const verifyGoogleIdentity = async (
  input: VerifyGoogleIdentityInput,
) => {
  // Exchange authorization code for Google tokens.
  const { tokens } = await googleOAuthClient.getToken({
    code: input.code,
    codeVerifier: input.codeVerifier,
  });

  if (!tokens.id_token) {
    throw new AppError("Google identity token was not provided", 401);
  }

  // Verify Google's ID token signature and audience.
  const ticket = await googleOAuthClient.verifyIdToken({
    idToken: tokens.id_token,
    audience: googleOAuthClient._clientId,
  });

  const payload = ticket.getPayload();

  if (
    !payload ||
    !payload.sub ||
    !payload.email ||
    !payload.email_verified ||
    !payload.name ||
    !payload.nonce
  ) {
    throw new AppError("Google account verification failed", 401);
  }

  // Verify the nonce against the original OAuth transaction.
  const receivedNonceHash = hashGoogleOAuthValue(payload.nonce);

  const expectedBuffer = Buffer.from(input.nonceHash, "hex");
  const receivedBuffer = Buffer.from(receivedNonceHash, "hex");

  if (
    expectedBuffer.length !== receivedBuffer.length ||
    !timingSafeEqual(expectedBuffer, receivedBuffer)
  ) {
    throw new AppError("Google authentication nonce is invalid", 401);
  }

  return {
    providerUserId: payload.sub,
    email: payload.email.toLowerCase(),
    name: payload.name.trim(),
    emailVerified: payload.email_verified,
  };
};
