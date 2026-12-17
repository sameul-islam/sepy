import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";

import { env } from "../config/env.js";

const ENCRYPTION_ALGORITHM = "aes-256-gcm";

const ENCRYPTION_AAD = Buffer.from(
  "sepy/google-oauth-pkce-verifier/v1",
  "utf8",
);

const getEncryptionKey = (): Buffer =>
  Buffer.from(env.GOOGLE_OAUTH_ENCRYPTION_KEY, "hex");

/**
 * Generates a cryptographically secure random token.
 */
export const createGoogleOAuthRandomToken = (byteLength = 32): string =>
  randomBytes(byteLength).toString("base64url");

/**
 * Creates a SHA-256 hash.
 */
export const hashGoogleOAuthValue = (value: string): string =>
  createHash("sha256").update(value, "utf8").digest("hex");

/**
 * Encrypts the PKCE code verifier using AES-256-GCM.
 *
 * Stored format:
 * v1.<iv>.<auth-tag>.<ciphertext>
 */
export const encryptGoogleOAuthValue = (value: string): string => {
  if (!value || typeof value !== "string") {
    throw new Error("A valid Google OAuth value is required");
  }

  const iv = randomBytes(12);

  const cipher = createCipheriv(ENCRYPTION_ALGORITHM, getEncryptionKey(), iv);

  cipher.setAAD(ENCRYPTION_AAD);

  const ciphertext = Buffer.concat([
    cipher.update(value, "utf8"),
    cipher.final(),
  ]);

  const authTag = cipher.getAuthTag();

  return [
    "v1",
    iv.toString("base64url"),
    authTag.toString("base64url"),
    ciphertext.toString("base64url"),
  ].join(".");
};

/**
 * Decrypts a previously encrypted Google OAuth value.
 */
export const decryptGoogleOAuthValue = (encryptedValue: string): string => {
  const parts = encryptedValue.split(".");

  if (
    parts.length !== 4 ||
    parts[0] !== "v1" ||
    !/^[A-Za-z0-9_-]+$/.test(parts[1]) ||
    !/^[A-Za-z0-9_-]+$/.test(parts[2]) ||
    !/^[A-Za-z0-9_-]+$/.test(parts[3])
  ) {
    throw new Error("Invalid encrypted Google OAuth value");
  }

  const [, encodedIv, encodedAuthTag, encodedCiphertext] = parts;

  const iv = Buffer.from(encodedIv, "base64url");
  const authTag = Buffer.from(encodedAuthTag, "base64url");
  const ciphertext = Buffer.from(encodedCiphertext, "base64url");

  if (iv.length !== 12 || authTag.length !== 16 || ciphertext.length === 0) {
    throw new Error("Invalid encrypted Google OAuth value");
  }

  try {
    const decipher = createDecipheriv(
      ENCRYPTION_ALGORITHM,
      getEncryptionKey(),
      iv,
    );

    decipher.setAAD(ENCRYPTION_AAD);
    decipher.setAuthTag(authTag);

    const plaintext = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]);

    return plaintext.toString("utf8");
  } catch {
    throw new Error("Unable to decrypt Google OAuth value");
  }
};
