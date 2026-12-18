import GoogleOAuthTransaction from "../models/GoogleOAuthTransaction.js";
import AppError from "../utils/AppError.js";

import {
  decryptGoogleOAuthValue,
  hashGoogleOAuthValue,
} from "../utils/googleOAuthCrypto.js";

interface VerifyGoogleOAuthTransactionInput {
  state: string;
  browserBinding: string;
}

export const verifyAndConsumeGoogleOAuthTransaction = async (
  input: VerifyGoogleOAuthTransactionInput,
) => {
  const now = new Date();

  const transaction = await GoogleOAuthTransaction.findOneAndUpdate(
    {
      stateHash: hashGoogleOAuthValue(input.state),
      browserBindingHash: hashGoogleOAuthValue(input.browserBinding),
      expiresAt: { $gt: now },
      consumedAt: null,
    },
    {
      $set: {
        consumedAt: now,
      },
    },
    {
      returnDocument: "after",
    },
  ).select("+nonceHash +codeVerifierEncrypted");

  if (!transaction) {
    throw new AppError(
      "Google authentication session is invalid or expired. Please try again.",
      400,
    );
  }

  return {
    transactionId: transaction._id.toString(),
    nonceHash: transaction.nonceHash,
    codeVerifier: decryptGoogleOAuthValue(transaction.codeVerifierEncrypted),
    purpose: transaction.purpose,
    reauthPurpose: transaction.reauthPurpose ?? "create_password",
    customerId: transaction.customerId?.toString() ?? null,
    customerSessionId: transaction.customerSessionId?.toString() ?? null,
  };
};
