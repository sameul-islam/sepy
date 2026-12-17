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

interface SendPasswordResetEmailInput {
  name: string;
  email: string;
  token: string;
}

export const sendCustomerPasswordResetEmail = async ({
  name,
  email,
  token,
}: SendPasswordResetEmailInput): Promise<void> => {
  const resetUrl = new URL("/reset-password", env.CLIENT_URL);
  resetUrl.searchParams.set("token", token);

  const logoUrl = new URL(
    "/images/brand/sepy-symbol.png",
    env.CLIENT_URL,
  ).toString();

  const safeName = escapeHtml(name);
  const safeResetUrl = escapeHtml(resetUrl.toString());
  const safeLogoUrl = escapeHtml(logoUrl);

  const subject = "Reset your SEPY account password";

  const text = `
Hello ${name},

We received a request to reset your SEPY account password.

You can reset your password using the link below:

${resetUrl.toString()}

This link will expire in 30 minutes and can only be used once.

If you did not request a password reset, you can safely ignore this email.

Thank you,
SEPY Team
  `.trim();

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light" />
  <meta name="supported-color-schemes" content="light" />
  <title>Reset your SEPY password</title>
</head>

<body
  style="
    margin:0;
    padding:0;
    background-color:#f2f2f2;
    color:#222222;
    font-family:Arial,Helvetica,sans-serif;
  "
>
  <table
    role="presentation"
    width="100%"
    border="0"
    cellspacing="0"
    cellpadding="0"
    bgcolor="#f2f2f2"
    style="width:100%;background-color:#f2f2f2;"
  >
    <tr>
      <td align="center" style="padding:32px 12px;">
        <table
          role="presentation"
          width="100%"
          border="0"
          cellspacing="0"
          cellpadding="0"
          bgcolor="#ffffff"
          style="
            width:100%;
            max-width:480px;
            background-color:#ffffff;
            border:1px solid #e9e9e9;
            border-radius:8px;
          "
        >
          <tr>
            <td style="padding:32px 28px;">

              <table
                role="presentation"
                width="100%"
                border="0"
                cellspacing="0"
                cellpadding="0"
              >
                <tr>
                  <td align="center" style="padding-bottom:30px;">
                    <img
                      src="${safeLogoUrl}"
                      width="78"
                      height="40"
                      alt="SEPY"
                      style="display:block;border:0;"
                    />

                    <p
                      style="
                        margin:12px 0 0;
                        color:#171717;
                        font-size:19px;
                        font-weight:bold;
                        letter-spacing:4px;
                      "
                    >
                      SEPY
                    </p>

                    <p
                      style="
                        margin:4px 0 0;
                        color:#999999;
                        font-size:9px;
                        letter-spacing:2px;
                      "
                    >
                      OFFICIAL ACCOUNT EMAIL
                    </p>
                  </td>
                </tr>
              </table>

              <h1
                style="
                  margin:0 0 18px;
                  color:#171717;
                  font-size:23px;
                  font-weight:600;
                  line-height:1.35;
                "
              >
                Reset your password
              </h1>

              <p
                style="
                  margin:0 0 14px;
                  color:#444444;
                  font-size:14px;
                  line-height:1.75;
                "
              >
                Hello ${safeName},
              </p>

              <p
                style="
                  margin:0;
                  color:#444444;
                  font-size:14px;
                  line-height:1.75;
                "
              >
                We received a request to reset your SEPY account
                password. Click the button below to choose a new
                password.
              </p>

              <table
                role="presentation"
                width="100%"
                border="0"
                cellspacing="0"
                cellpadding="0"
                style="margin:28px 0;"
              >
                <tr>
                  <td align="center">
                    <table
                      role="presentation"
                      border="0"
                      cellspacing="0"
                      cellpadding="0"
                    >
                      <tr>
                        <td
                          align="center"
                          bgcolor="#404040"
                          style="
                            background-color:#404040;
                            border:2px solid #404040;
                            border-radius:4px;
                          "
                        >
                          <a
                            href="${safeResetUrl}"
                            target="_blank"
                            style="
                              display:inline-block;
                              padding:14px 28px;
                              color:#ffffff !important;
                              background-color:#404040;
                              font-size:14px;
                              font-weight:bold;
                              text-decoration:none;
                              border-radius:4px;
                            "
                          >
                            Reset Password
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <table
                role="presentation"
                width="100%"
                border="0"
                cellspacing="0"
                cellpadding="0"
                bgcolor="#f5f5f5"
                style="
                  background-color:#f5f5f5;
                  border-radius:5px;
                "
              >
                <tr>
                  <td style="padding:14px 15px;">
                    <p
                      style="
                        margin:0 0 7px;
                        color:#555555;
                        font-size:12px;
                        line-height:1.65;
                      "
                    >
                      This password reset link expires in
                      <strong>30 minutes</strong> and can only
                      be used once.
                    </p>

                    <p
                      style="
                        margin:0;
                        color:#777777;
                        font-size:12px;
                        line-height:1.65;
                      "
                    >
                      If you did not request a password reset,
                      you can safely ignore this email.
                    </p>
                  </td>
                </tr>
              </table>

              <table
                role="presentation"
                width="100%"
                border="0"
                cellspacing="0"
                cellpadding="0"
                style="margin-top:28px;"
              >
                <tr>
                  <td
                    style="
                      border-top:1px solid #eeeeee;
                      padding-top:20px;
                    "
                  >
                    <p
                      style="
                        margin:0;
                        color:#999999;
                        font-size:11px;
                        line-height:1.7;
                        text-align:center;
                      "
                    >
                      This is an automated email from SEPY.
                      Please do not reply to this message.
                    </p>

                    <p
                      style="
                        margin:10px 0 0;
                        color:#aaaaaa;
                        font-size:11px;
                        text-align:center;
                      "
                    >
                      &copy; ${new Date().getFullYear()} SEPY.
                      All rights reserved.
                    </p>
                  </td>
                </tr>
              </table>

            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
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
