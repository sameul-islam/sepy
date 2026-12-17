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

  const logoUrl = new URL(
    "/images/brand/sepy-symbol.png",
    env.CLIENT_URL,
  ).toString();

  const safeName = escapeHtml(name);
  const safeVerificationUrl = escapeHtml(verificationUrl.toString());
  const safeLogoUrl = escapeHtml(logoUrl);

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
  <meta name="color-scheme" content="light" />
  <meta name="supported-color-schemes" content="light" />
  <title>Verify your SEPY account</title>
  <style>
    :root {
      color-scheme: light;
      supported-color-schemes: light;
    }

    @media only screen and (max-width: 480px) {
      .email-outer {
        padding: 16px 8px !important;
      }

      .email-card {
        padding: 26px 20px !important;
      }

      .email-heading {
        font-size: 21px !important;
      }
    }
  </style>
</head>

<body
  style="
    margin:0;
    padding:0;
    background-color:#f2f2f2;
    color:#222222;
    font-family:Arial,Helvetica,sans-serif;
    color-scheme:light;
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
      <td
        class="email-outer"
        align="center"
        style="padding:32px 12px;"
      >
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
            overflow:hidden;
          "
        >
          <tr>
            <td
              class="email-card"
              style="
                padding:32px 28px;
                background-color:#ffffff;
                color:#222222;
              "
            >
              <!-- Brand -->
              <table
                role="presentation"
                width="100%"
                border="0"
                cellspacing="0"
                cellpadding="0"
              >
                <tr>
                  <td align="center" style="padding-bottom:30px;">
                    <table
                      role="presentation"
                      border="0"
                      cellspacing="0"
                      cellpadding="0"
                    >
                      <tr>
                        <td
                          align="center"
                          valign="middle"
                          bgcolor="#171717"
                          style="
                            width:100px;
                            height:54px;
                            background-color:#171717;
                            border-radius:5px;
                          "
                        >
                          <img
                            src="${safeLogoUrl}"
                            width="78"
                            height="40"
                            alt="SEPY"
                            style="
                              display:block;
                              width:78px;
                              height:40px;
                              border:0;
                              outline:none;
                              text-decoration:none;
                            "
                          />
                        </td>
                      </tr>
                    </table>

                    <p
                      style="
                        margin:12px 0 0;
                        color:#171717;
                        font-size:19px;
                        font-weight:bold;
                        letter-spacing:4px;
                        line-height:1.4;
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
                        line-height:1.5;
                      "
                    >
                      OFFICIAL ACCOUNT EMAIL
                    </p>
                  </td>
                </tr>
              </table>

              <!-- Main Content -->
              <h1
                class="email-heading"
                style="
                  margin:0 0 18px;
                  color:#171717;
                  font-size:23px;
                  font-weight:600;
                  line-height:1.35;
                "
              >
                Verify your email address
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
                Thank you for creating your SEPY account.
                Please verify your email address to activate
                your account and get started.
              </p>

              <!-- Verification Button -->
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
                            href="${safeVerificationUrl}"
                            target="_blank"
                            style="
                              display:inline-block;
                              padding:14px 28px;
                              color:#ffffff !important;
                              background-color:#404040;
                              font-family:Arial,Helvetica,sans-serif;
                              font-size:14px;
                              font-weight:bold;
                              line-height:1.4;
                              text-decoration:none;
                              border-radius:4px;
                            "
                          >
                            Verify Email Address
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <!-- Security Information -->
              <table
                role="presentation"
                width="100%"
                border="0"
                cellspacing="0"
                cellpadding="0"
                bgcolor="#f5f5f5"
                style="
                  width:100%;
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
                      This verification link expires in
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
                      If you did not create this account,
                      you can safely ignore this email.
                    </p>
                  </td>
                </tr>
              </table>

              <!-- Footer -->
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
                        line-height:1.5;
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
