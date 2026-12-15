import {
  createCipheriv,
  createDecipheriv,
  createHash,
  hkdfSync,
  randomBytes,
} from "node:crypto";

import type { CookieOptions, Response } from "express";

import { env } from "../config/env.js";

export const CUSTOMER_REFRESH_COOKIE = "sepy_customer_refresh";

export const CUSTOMER_SESSION_DURATION_MS = 30 * 24 * 60 * 60 * 1000;

const ENCRYPTION_INFO = Buffer.from(
  "sepy/customer/refresh-encryption/v1",
  "utf8",
);

const HKDF_SALT = Buffer.from("sepy-customer-auth-v1", "utf8");

const ENCRYPTION_AAD = Buffer.from("sepy-customer-refresh-token:v1", "utf8");

const getMasterKey = (): Buffer =>
  Buffer.from(env.CUSTOMER_REFRESH_ENCRYPTION_KEY, "hex");

const deriveEncryptionKey = (): Buffer =>
  Buffer.from(
    hkdfSync("sha256", getMasterKey(), HKDF_SALT, ENCRYPTION_INFO, 32),
  );

const getRefreshCookieOptions = (): CookieOptions => ({
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/api/v1/auth/customer",
});

export const createCustomerRefreshToken = (): string =>
  randomBytes(64).toString("base64url");

export const hashCustomerRefreshToken = (token: string): string =>
  createHash("sha256").update(token, "utf8").digest("hex");

/**
 * Encrypts a customer refresh token using AES-256-GCM.
 *
 * Stored format:
 * v1.<iv>.<auth-tag>.<ciphertext>
 */
export const encryptCustomerRefreshToken = (token: string): string => {
  if (!token || typeof token !== "string") {
    throw new Error("A valid customer refresh token is required");
  }

  const iv = randomBytes(12);

  const cipher = createCipheriv("aes-256-gcm", deriveEncryptionKey(), iv);

  cipher.setAAD(ENCRYPTION_AAD);

  const ciphertext = Buffer.concat([
    cipher.update(token, "utf8"),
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
 * Decrypts a previously encrypted customer refresh token.
 */
export const decryptCustomerRefreshToken = (encryptedToken: string): string => {
  const parts = encryptedToken.split(".");

  if (
    parts.length !== 4 ||
    parts[0] !== "v1" ||
    !/^[A-Za-z0-9_-]+$/.test(parts[1]) ||
    !/^[A-Za-z0-9_-]+$/.test(parts[2]) ||
    !/^[A-Za-z0-9_-]+$/.test(parts[3])
  ) {
    throw new Error("Invalid encrypted customer refresh token");
  }

  const [, encodedIv, encodedAuthTag, encodedCiphertext] = parts;

  const iv = Buffer.from(encodedIv, "base64url");
  const authTag = Buffer.from(encodedAuthTag, "base64url");
  const ciphertext = Buffer.from(encodedCiphertext, "base64url");

  if (iv.length !== 12 || authTag.length !== 16 || ciphertext.length === 0) {
    throw new Error("Invalid encrypted customer refresh token");
  }

  try {
    const decipher = createDecipheriv("aes-256-gcm", deriveEncryptionKey(), iv);

    decipher.setAAD(ENCRYPTION_AAD);
    decipher.setAuthTag(authTag);

    const plaintext = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]);

    return plaintext.toString("utf8");
  } catch {
    throw new Error("Unable to decrypt customer refresh token");
  }
};

export const setCustomerRefreshCookie = (
  res: Response,
  token: string,
): void => {
  res.cookie(CUSTOMER_REFRESH_COOKIE, token, {
    ...getRefreshCookieOptions(),
    maxAge: CUSTOMER_SESSION_DURATION_MS,
  });
};

export const clearCustomerRefreshCookie = (res: Response): void => {
  res.clearCookie(CUSTOMER_REFRESH_COOKIE, getRefreshCookieOptions());
};
