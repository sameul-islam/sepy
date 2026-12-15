import nodemailer from "nodemailer";
import type { SendMailOptions, Transporter } from "nodemailer";
import { env } from "../config/env.js";
import AppError from "../utils/AppError.js";

let transporter: Transporter | null = null;

const getTransporter = (): Transporter => {
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS || !env.SMTP_FROM) {
    throw new AppError("Email service is not configured", 503);
  }

  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
      pool: true,
      maxConnections: 3,
      maxMessages: 100,
    });
  }

  return transporter;
};

interface SendEmailInput {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export const sendEmail = async ({
  to,
  subject,
  text,
  html,
}: SendEmailInput): Promise<void> => {
  const mailer = getTransporter();

  const mailOptions: SendMailOptions = {
    from: env.SMTP_FROM,
    to,
    subject,
    text,
    html,
  };

  await mailer.sendMail(mailOptions);
};
