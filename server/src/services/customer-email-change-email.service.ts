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

interface SendEmailChangeVerificationInput {
  name: string;
  email: string;
  token: string;
}

interface SendEmailChangeNotificationInput {
  name: string;
  email: string;
  newEmail: string;
}

export const sendCustomerEmailChangeVerificationEmail = async ({
  name,
  email,
  token,
}: SendEmailChangeVerificationInput): Promise<void> => {
  const verificationUrl = new URL("/verify-email-change", env.CLIENT_URL);
  verificationUrl.searchParams.set("token", token);

  const safeName = escapeHtml(name);
  const safeVerificationUrl = escapeHtml(verificationUrl.toString());

  const subject = "Verify your new SEPY email address";

  const text = `
Hello ${name},

A request was made to change the email address associated with your SEPY account.

Please verify your new email address by opening the link below:

${verificationUrl.toString()}

Your current email address will remain unchanged until verification is completed.

This link will expire in 30 minutes and can only be used once.

If you did not request this change, you can safely ignore this email.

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
  <title>Verify your new SEPY email address</title>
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
              <div style="text-align:center;padding-bottom:30px;">
                <p
                  style="
                    margin:0;
                    color:#171717;
                    font-size:22px;
                    font-weight:bold;
                    letter-spacing:4px;
                  "
                >
                  SEPY
                </p>

                <p
                  style="
                    margin:6px 0 0;
                    color:#999999;
                    font-size:9px;
                    letter-spacing:2px;
                  "
                >
                  OFFICIAL ACCOUNT EMAIL
                </p>
              </div>

              <h1
                style="
                  margin:0 0 18px;
                  color:#171717;
                  font-size:23px;
                  font-weight:600;
                  line-height:1.35;
                "
              >
                Verify your new email address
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
                A request was made to change the email address
                associated with your SEPY account.
                Please verify this new address to complete the change.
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
                            href="${safeVerificationUrl}"
                            target="_blank"
                            style="
                              display:inline-block;
                              padding:14px 28px;
                              color:#ffffff;
                              background-color:#404040;
                              font-size:14px;
                              font-weight:bold;
                              line-height:1.4;
                              text-decoration:none;
                              border-radius:4px;
                            "
                          >
                            Verify New Email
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
                      Your current email address will remain
                      unchanged until verification is completed.
                    </p>

                    <p
                      style="
                        margin:0 0 7px;
                        color:#555555;
                        font-size:12px;
                        line-height:1.65;
                      "
                    >
                      This link expires in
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
                      If you did not request this change,
                      you can safely ignore this email.
                    </p>
                  </td>
                </tr>
              </table>

              <div
                style="
                  margin-top:28px;
                  border-top:1px solid #eeeeee;
                  padding-top:20px;
                  text-align:center;
                "
              >
                <p
                  style="
                    margin:0;
                    color:#999999;
                    font-size:11px;
                    line-height:1.7;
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
                  "
                >
                  &copy; ${new Date().getFullYear()} SEPY.
                  All rights reserved.
                </p>
              </div>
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

export const sendCustomerEmailChangeNotificationEmail = async ({
  name,
  email,
  newEmail,
}: SendEmailChangeNotificationInput): Promise<void> => {
  const safeName = escapeHtml(name);
  const safeNewEmail = escapeHtml(newEmail);

  const subject = "SEPY account email change requested";

  const text = `
Hello ${name},

A request was made to change the email address associated with your SEPY account.

Requested new email address: ${newEmail}

Your current email address has not been changed yet. The change will only take effect after the new email address is verified.

If you did not request this change, we recommend reviewing your account security and changing your password if necessary.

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
  <title>SEPY account email change requested</title>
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
              <div style="text-align:center;padding-bottom:30px;">
                <p
                  style="
                    margin:0;
                    color:#171717;
                    font-size:22px;
                    font-weight:bold;
                    letter-spacing:4px;
                  "
                >
                  SEPY
                </p>

                <p
                  style="
                    margin:6px 0 0;
                    color:#999999;
                    font-size:9px;
                    letter-spacing:2px;
                  "
                >
                  ACCOUNT SECURITY NOTIFICATION
                </p>
              </div>

              <h1
                style="
                  margin:0 0 18px;
                  color:#171717;
                  font-size:23px;
                  font-weight:600;
                  line-height:1.35;
                "
              >
                Email change requested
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
                A request was made to change the email address
                associated with your SEPY account.
              </p>

              <table
                role="presentation"
                width="100%"
                border="0"
                cellspacing="0"
                cellpadding="0"
                bgcolor="#f5f5f5"
                style="
                  width:100%;
                  margin-top:22px;
                  background-color:#f5f5f5;
                  border-radius:5px;
                "
              >
                <tr>
                  <td style="padding:16px;">
                    <p
                      style="
                        margin:0 0 7px;
                        color:#777777;
                        font-size:12px;
                      "
                    >
                      Requested new email address
                    </p>

                    <p
                      style="
                        margin:0;
                        color:#171717;
                        font-size:14px;
                        font-weight:bold;
                        line-height:1.6;
                        word-break:break-word;
                      "
                    >
                      ${safeNewEmail}
                    </p>
                  </td>
                </tr>
              </table>

              <p
                style="
                  margin:22px 0 14px;
                  color:#444444;
                  font-size:13px;
                  line-height:1.75;
                "
              >
                Your current email address has not been changed.
                The change will only take effect after the new
                address is verified.
              </p>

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
                        margin:0;
                        color:#555555;
                        font-size:12px;
                        line-height:1.7;
                      "
                    >
                      If you did not request this change,
                      we recommend reviewing your account security
                      and changing your password if necessary.
                    </p>
                  </td>
                </tr>
              </table>

              <div
                style="
                  margin-top:28px;
                  border-top:1px solid #eeeeee;
                  padding-top:20px;
                  text-align:center;
                "
              >
                <p
                  style="
                    margin:0;
                    color:#999999;
                    font-size:11px;
                    line-height:1.7;
                  "
                >
                  This is an automated security notification from SEPY.
                  Please do not reply to this message.
                </p>

                <p
                  style="
                    margin:10px 0 0;
                    color:#aaaaaa;
                    font-size:11px;
                  "
                >
                  &copy; ${new Date().getFullYear()} SEPY.
                  All rights reserved.
                </p>
              </div>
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
