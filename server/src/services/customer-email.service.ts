import { env } from "../config/env.js";
import { sendEmail } from "./email.service.js";

const escapeHtml = (value: string): string => {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[character] ?? character;
  });
};

interface SendVerificationEmailInput {
  name: string;
  email: string;
  token: string;
}

export const sendCustomerVerificationEmail = async ({
  name,
  email,
  token,
}: SendVerificationEmailInput): Promise<void> => {
  const verificationUrl = new URL("/verify-email", env.CLIENT_URL);

  verificationUrl.searchParams.set("token", token);

  const safeName = escapeHtml(name);

  const subject = "Verify your SEPY account";

  const text = `
Hello ${name},

Thank you for creating your SEPY account.

Please verify your email address by opening the link below:

${verificationUrl.toString()}

This link will expire in 30 minutes and can only be used once.

If you did not create this account, you can ignore this email.

Thank you,
SEPY Team
  `.trim();

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Verify your SEPY account</title>
</head>
<body style="margin:0;padding:40px 16px;background-color:#f5f5f5;font-family:Arial,Helvetica,sans-serif;color:#222;">
  <div style="max-width:520px;margin:0 auto;background:#ffffff;padding:40px 32px;border-radius:8px;">

    <h1 style="margin:0 0 28px;text-align:center;font-size:28px;letter-spacing:3px;">
      SEPY
    </h1>

    <h2 style="margin:0 0 16px;font-size:22px;">
      Verify your email address
    </h2>

    <p style="font-size:15px;line-height:1.7;">
      Hello ${safeName},
    </p>

    <p style="font-size:15px;line-height:1.7;">
      Thank you for creating your SEPY account.
      Please verify your email address to activate your account.
    </p>

    <div style="text-align:center;margin:32px 0;">
      <a
        href="${escapeHtml(verificationUrl.toString())}"
        style="display:inline-block;padding:14px 30px;background:#111111;color:#ffffff;text-decoration:none;border-radius:4px;font-size:15px;font-weight:bold;"
      >
        Verify Email Address
      </a>
    </div>

    <p style="font-size:13px;line-height:1.7;color:#666;">
      This verification link expires in 30 minutes and can only be used once.
    </p>

    <p style="font-size:13px;line-height:1.7;color:#666;">
      If you did not create this account, you can safely ignore this email.
    </p>

    <hr style="border:0;border-top:1px solid #eeeeee;margin:32px 0;" />

    <p style="margin:0;text-align:center;font-size:12px;color:#888;">
      © ${new Date().getFullYear()} SEPY. All rights reserved.
    </p>

  </div>
</body>
</html>
  `.trim();

  await sendEmail({
    to: email,
    subject,
    text,
    html,
  });
};
