import "dotenv/config";
import { z } from "zod";

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "production", "test"])
      .default("development"),

    PORT: z.coerce.number().int().min(1).max(65535).default(5000),

    MONGODB_URI: z
      .string()
      .trim()
      .min(1, "MONGODB_URI is required")
      .refine(
        (value) =>
          value.startsWith("mongodb://") || value.startsWith("mongodb+srv://"),
        "MONGODB_URI must be a valid MongoDB connection URI",
      ),

    JWT_ACCESS_SECRET: z
      .string()
      .min(32, "JWT_ACCESS_SECRET must be at least 32 characters"),

    CUSTOMER_JWT_ACCESS_SECRET: z
      .string()
      .min(32, "CUSTOMER_JWT_ACCESS_SECRET must be at least 32 characters"),

    ADMIN_EMAIL: z
      .string()
      .trim()
      .email("ADMIN_EMAIL must be a valid email")
      .transform((value) => value.toLowerCase()),

    ADMIN_PASSWORD: z
      .string()
      .min(12, "ADMIN_PASSWORD must be at least 12 characters"),

    CLIENT_URL: z.string().url("CLIENT_URL must be a valid URL"),
    ADMIN_URL: z.string().url("ADMIN_URL must be a valid URL"),

    GOOGLE_CLIENT_ID: z.string().trim().min(1, "GOOGLE_CLIENT_ID is required"),

    GOOGLE_CLIENT_SECRET: z.string().min(1, "GOOGLE_CLIENT_SECRET is required"),

    GOOGLE_CALLBACK_URL: z
      .string()
      .url("GOOGLE_CALLBACK_URL must be a valid URL"),

    GOOGLE_OAUTH_ENCRYPTION_KEY: z
      .string()
      .regex(
        /^[a-fA-F0-9]{64}$/,
        "GOOGLE_OAUTH_ENCRYPTION_KEY must be exactly 64 hexadecimal characters",
      )
      .transform((value) => value.toLowerCase()),

    SMTP_HOST: z.string().trim().min(1).optional(),

    SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),

    SMTP_SECURE: z
      .enum(["true", "false"])
      .default("false")
      .transform((value) => value === "true"),

    SMTP_USER: z.string().trim().min(1).optional(),

    SMTP_PASS: z.string().min(1).optional(),

    SMTP_FROM: z.string().trim().email().optional(),
    ADMIN_REFRESH_ENCRYPTION_KEY: z
      .string()
      .regex(
        /^[a-fA-F0-9]{64}$/,
        "ADMIN_REFRESH_ENCRYPTION_KEY must be exactly 64 hexadecimal characters",
      )
      .transform((value) => value.toLowerCase()),

    CUSTOMER_REFRESH_ENCRYPTION_KEY: z
      .string()
      .regex(
        /^[a-fA-F0-9]{64}$/,
        "CUSTOMER_REFRESH_ENCRYPTION_KEY must be exactly 64 hexadecimal characters",
      )
      .transform((value) => value.toLowerCase()),

    CLOUDINARY_CLOUD_NAME: z
      .string()
      .trim()
      .min(1, "CLOUDINARY_CLOUD_NAME is required"),

    CLOUDINARY_API_KEY: z
      .string()
      .trim()
      .min(1, "CLOUDINARY_API_KEY is required"),

    CLOUDINARY_API_SECRET: z
      .string()
      .min(1, "CLOUDINARY_API_SECRET is required"),
  })

  .superRefine((data, ctx) => {
    const smtpCredentials = [
      data.SMTP_HOST,
      data.SMTP_USER,
      data.SMTP_PASS,
      data.SMTP_FROM,
    ];

    const hasAnySmtpSetting = smtpCredentials.some(
      (value) => value !== undefined,
    );

    if (
      hasAnySmtpSetting &&
      smtpCredentials.some((value) => value === undefined)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["SMTP_HOST"],
        message:
          "SMTP_HOST, SMTP_USER, SMTP_PASS and SMTP_FROM must be configured together",
      });
    }

    if (
      data.ADMIN_REFRESH_ENCRYPTION_KEY === data.CUSTOMER_REFRESH_ENCRYPTION_KEY
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["CUSTOMER_REFRESH_ENCRYPTION_KEY"],
        message: "Customer and Admin refresh encryption keys must be different",
      });
    }

    if (
      data.GOOGLE_OAUTH_ENCRYPTION_KEY ===
        data.CUSTOMER_REFRESH_ENCRYPTION_KEY ||
      data.GOOGLE_OAUTH_ENCRYPTION_KEY === data.ADMIN_REFRESH_ENCRYPTION_KEY
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["GOOGLE_OAUTH_ENCRYPTION_KEY"],
        message:
          "Google OAuth and refresh token encryption keys must be different",
      });
    }

    if (data.JWT_ACCESS_SECRET === data.CUSTOMER_JWT_ACCESS_SECRET) {
      ctx.addIssue({
        code: "custom",
        path: ["CUSTOMER_JWT_ACCESS_SECRET"],
        message: "Customer and Admin JWT access secrets must be different",
      });
    }

    if (data.NODE_ENV !== "production") {
      return;
    }

    const placeholderSecrets = [
      "your-secret",
      "change-me",
      "secret",
      "your-secret-at-least-32-characters-long",
    ];

    if (
      placeholderSecrets.includes(data.JWT_ACCESS_SECRET.trim().toLowerCase())
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["JWT_ACCESS_SECRET"],
        message:
          "JWT_ACCESS_SECRET must not use a placeholder secret in production",
      });
    }

    if (
      placeholderSecrets.includes(
        data.CUSTOMER_JWT_ACCESS_SECRET.trim().toLowerCase(),
      )
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["CUSTOMER_JWT_ACCESS_SECRET"],
        message:
          "CUSTOMER_JWT_ACCESS_SECRET must not use a placeholder secret in production",
      });
    }

    const appUrls = [
      { key: "CLIENT_URL", value: data.CLIENT_URL },
      { key: "ADMIN_URL", value: data.ADMIN_URL },
    ] as const;

    for (const { key, value } of appUrls) {
      const appUrl = new URL(value);

      if (appUrl.protocol !== "https:") {
        ctx.addIssue({
          code: "custom",
          path: [key],
          message: `${key} must use HTTPS in production`,
        });
      }

      if (["localhost", "127.0.0.1", "::1"].includes(appUrl.hostname)) {
        ctx.addIssue({
          code: "custom",
          path: [key],
          message: `${key} must not use localhost in production`,
        });
      }
    }
  });

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error("Invalid environment configuration:");
  console.error(parsedEnv.error.flatten().fieldErrors);

  process.exit(1);
}

export const env = parsedEnv.data;
