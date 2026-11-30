import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  hkdfSync,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import type { CookieOptions, Response } from "express";
import { env } from "../config/env.js";

export const ADMIN_REFRESH_COOKIE = "sepy_admin_refresh";
export const ADMIN_SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

const ENCRYPTION_INFO = Buffer.from("sepy/admin/refresh-encryption/v1", "utf8");

const OPERATION_HMAC_INFO = Buffer.from(
  "sepy/admin/refresh-operation-hmac/v1",
  "utf8",
);

const HKDF_SALT = Buffer.from("sepy-admin-auth-v1", "utf8");
const ENCRYPTION_AAD = Buffer.from("sepy-admin-refresh-token:v1", "utf8");

const getMasterKey = (): Buffer =>
  Buffer.from(env.ADMIN_REFRESH_ENCRYPTION_KEY, "hex");

const deriveKey = (info: Buffer): Buffer =>
  Buffer.from(hkdfSync("sha256", getMasterKey(), HKDF_SALT, info, 32));

const getRefreshCookieOptions = (): CookieOptions => ({
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/api/v1/auth",
});

export const createRefreshToken = (): string =>
  randomBytes(64).toString("base64url");

export const hashRefreshToken = (token: string): string =>
  createHash("sha256").update(token).digest("hex");

/**
 * Encrypts a refresh token using AES-256-GCM.
 *
 * Stored format:
 * v1.<iv>.<auth-tag>.<ciphertext>
 */
export const encryptRefreshToken = (token: string): string => {
  if (!token || typeof token !== "string") {
    throw new Error("A valid refresh token is required for encryption");
  }

  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", deriveKey(ENCRYPTION_INFO), iv);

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
 * Decrypts a refresh token previously encrypted by encryptRefreshToken().
 * Authentication failures are intentionally exposed as generic errors.
 */
export const decryptRefreshToken = (encryptedToken: string): string => {
  const parts = encryptedToken.split(".");

  if (
    parts.length !== 4 ||
    parts[0] !== "v1" ||
    !/^[A-Za-z0-9_-]+$/.test(parts[1]) ||
    !/^[A-Za-z0-9_-]+$/.test(parts[2]) ||
    !/^[A-Za-z0-9_-]+$/.test(parts[3])
  ) {
    throw new Error("Invalid encrypted refresh token");
  }

  const [, encodedIv, encodedAuthTag, encodedCiphertext] = parts;

  const iv = Buffer.from(encodedIv, "base64url");
  const authTag = Buffer.from(encodedAuthTag, "base64url");
  const ciphertext = Buffer.from(encodedCiphertext, "base64url");

  if (iv.length !== 12 || authTag.length !== 16 || ciphertext.length === 0) {
    throw new Error("Invalid encrypted refresh token");
  }

  try {
    const decipher = createDecipheriv(
      "aes-256-gcm",
      deriveKey(ENCRYPTION_INFO),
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
    throw new Error("Unable to decrypt refresh token");
  }
};

/**
 * Creates a deterministic, purpose-specific HMAC proof for a refresh token.
 * The Admin BFF will generate the same proof using the shared secret.
 */
export const createRefreshOperationProof = (token: string): string =>
  createHmac("sha256", deriveKey(OPERATION_HMAC_INFO))
    .update("sepy-admin-refresh:v1:", "utf8")
    .update(token, "utf8")
    .digest("base64url");

/**
 * Verifies the BFF operation proof without ordinary string comparison.
 */
export const verifyRefreshOperationProof = (
  token: string,
  suppliedProof: string | undefined,
): boolean => {
  if (!suppliedProof || !/^[A-Za-z0-9_-]{43}$/.test(suppliedProof)) {
    return false;
  }

  const expected = Buffer.from(createRefreshOperationProof(token), "base64url");
  const supplied = Buffer.from(suppliedProof, "base64url");

  return (
    expected.length === supplied.length && timingSafeEqual(expected, supplied)
  );
};

export const setRefreshCookie = (res: Response, token: string): void => {
  res.cookie(ADMIN_REFRESH_COOKIE, token, {
    ...getRefreshCookieOptions(),
    maxAge: ADMIN_SESSION_DURATION_MS,
  });
};

export const clearRefreshCookie = (res: Response): void => {
  res.clearCookie(ADMIN_REFRESH_COOKIE, getRefreshCookieOptions());
};
