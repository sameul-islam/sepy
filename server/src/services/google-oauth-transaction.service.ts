import { createHash } from "node:crypto";

import GoogleOAuthTransaction from "../models/GoogleOAuthTransaction.js";

import {
  createGoogleOAuthRandomToken,
  encryptGoogleOAuthValue,
  hashGoogleOAuthValue,
} from "../utils/googleOAuthCrypto.js";

interface CreateGoogleOAuthTransactionInput {
  purpose?: "sign_in" | "reauthentication";
  reauthPurpose?: "create_password" | "change_email";
  customerId?: string;
  customerSessionId?: string;
}

const GOOGLE_OAUTH_TRANSACTION_DURATION_MS = 10 * 60 * 1000;

export const createGoogleOAuthTransaction = async (
  input: CreateGoogleOAuthTransactionInput = {},
) => {
  // Generate OAuth security values.
  const state = createGoogleOAuthRandomToken(32);
  const nonce = createGoogleOAuthRandomToken(32);
  const codeVerifier = createGoogleOAuthRandomToken(32);
  const browserBinding = createGoogleOAuthRandomToken(32);

  // Generate PKCE S256 challenge.
  const codeChallenge = createHash("sha256")
    .update(codeVerifier, "utf8")
    .digest("base64url");

  // Store only hashed or encrypted sensitive values.
  const expiresAt = new Date(Date.now() + GOOGLE_OAUTH_TRANSACTION_DURATION_MS);

  await GoogleOAuthTransaction.create({
    stateHash: hashGoogleOAuthValue(state),
    nonceHash: hashGoogleOAuthValue(nonce),
    codeVerifierEncrypted: encryptGoogleOAuthValue(codeVerifier),
    browserBindingHash: hashGoogleOAuthValue(browserBinding),
    expiresAt,
    purpose: input.purpose ?? "sign_in",
    reauthPurpose:
      input.purpose === "reauthentication"
        ? (input.reauthPurpose ?? "create_password")
        : null,
    customerId: input.customerId ?? null,
    customerSessionId: input.customerSessionId ?? null,
  });

  // Return plaintext values only for the OAuth initiation flow.
  return {
    state,
    nonce,
    codeChallenge,
    codeChallengeMethod: "S256" as const,
    browserBinding,
    expiresAt,
  };
};
