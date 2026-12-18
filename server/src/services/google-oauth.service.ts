import { CodeChallengeMethod, OAuth2Client } from "google-auth-library";

import { env } from "../config/env.js";
import { createGoogleOAuthTransaction } from "./google-oauth-transaction.service.js";

const googleOAuthClient = new OAuth2Client(
  env.GOOGLE_CLIENT_ID,
  env.GOOGLE_CLIENT_SECRET,
  env.GOOGLE_CALLBACK_URL,
);

const GOOGLE_OAUTH_SCOPES = ["openid", "email", "profile"];

interface CreateGoogleAuthorizationUrlInput {
  purpose?: "sign_in" | "reauthentication";
  reauthPurpose?: "create_password" | "change_email";
  customerId?: string;
  customerSessionId?: string;
}

export const createGoogleAuthorizationUrl = async (
  input: CreateGoogleAuthorizationUrlInput = {},
) => {
  const transaction = await createGoogleOAuthTransaction(input);

  const authorizationUrl = googleOAuthClient.generateAuthUrl({
    response_type: "code",

    scope: GOOGLE_OAUTH_SCOPES,

    state: transaction.state,

    nonce: transaction.nonce,

    code_challenge: transaction.codeChallenge,

    code_challenge_method: CodeChallengeMethod.S256,

    access_type: "online",
  });

  return {
    authorizationUrl,
    browserBinding: transaction.browserBinding,
    expiresAt: transaction.expiresAt,
  };
};

export { googleOAuthClient };
