import type { Request, Response, NextFunction } from "express";

import { env } from "../config/env.js";

import { registerCustomer } from "../services/customer-auth.service.js";
import { verifyCustomerEmail } from "../services/customer-email-verification.service.js";

import { resendCustomerVerificationEmail } from "../services/customer-resend-verification.service.js";

import { requestCustomerPasswordReset } from "../services/customer-password-reset.service.js";
import { resetCustomerPassword } from "../services/customer-password-update.service.js";

import { changeCustomerPassword } from "../services/customer-password-change.service.js";

import { requestCustomerEmailChange } from "../services/customer-email-change.service.js";

import { verifyCustomerEmailChange } from "../services/customer-email-change-verification.service.js";

import type {
  CustomerRegisterInput,
  CustomerVerifyEmailInput,
  CustomerResendVerificationInput,
  CustomerLoginInput,
  CustomerForgotPasswordInput,
  CustomerResetPasswordInput,
} from "../schemas/customer-auth.schema.js";

import type { ChangeCustomerPasswordInput } from "../schemas/customer-password.schema.js";

import type {
  RequestCustomerEmailChangeInput,
  VerifyCustomerEmailChangeInput,
} from "../schemas/customer-email-change.schema.js";

import AppError from "../utils/AppError.js";
import { sendSuccess } from "../utils/apiResponse.js";

import { loginCustomer } from "../services/customer-login.service.js";

import { setCustomerRefreshCookie } from "../utils/customerSession.js";

export const customerRegister = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { name, email, password } = res.locals.validatedData
      .body as CustomerRegisterInput;

    await registerCustomer({
      name,
      email,
      password,
    });

    sendSuccess(
      res,
      202,
      "If registration can be completed, a verification email will be sent.",
      {},
    );
  } catch (error) {
    next(error);
  }
};

export const customerVerifyEmail = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { token } = res.locals.validatedData.body as CustomerVerifyEmailInput;

    const result = await verifyCustomerEmail(token);

    if (!result) {
      throw new AppError("Invalid or expired verification link", 400);
    }

    setCustomerRefreshCookie(res, result.refreshToken);

    sendSuccess(res, 200, "Your email has been verified successfully.", {
      accessToken: result.accessToken,
      tokenType: result.tokenType,
      expiresIn: result.expiresIn,
      customer: result.customer,
    });
  } catch (error) {
    next(error);
  }
};

export const customerResendVerification = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { email } = res.locals.validatedData
      .body as CustomerResendVerificationInput;

    await resendCustomerVerificationEmail(email);

    sendSuccess(
      res,
      202,
      "If your account requires verification, an email will be sent.",
      {},
    );
  } catch (error) {
    next(error);
  }
};

export const customerLogin = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { email, password } = res.locals.validatedData
      .body as CustomerLoginInput;

    const result = await loginCustomer({
      email,
      password,
    });

    setCustomerRefreshCookie(res, result.refreshToken);

    sendSuccess(res, 200, "Login successful", {
      accessToken: result.accessToken,
      tokenType: result.tokenType,
      expiresIn: result.expiresIn,
      customer: result.customer,
    });
  } catch (error) {
    next(error);
  }
};

export const customerForgotPassword = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { email } = res.locals.validatedData
      .body as CustomerForgotPasswordInput;

    await requestCustomerPasswordReset(email);

    sendSuccess(
      res,
      202,
      "If an account exists with this email, a password reset link will be sent.",
      {},
    );
  } catch (error) {
    next(error);
  }
};

export const customerResetPassword = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { token, password } = res.locals.validatedData
      .body as CustomerResetPasswordInput;

    await resetCustomerPassword({
      token,
      password,
    });

    sendSuccess(
      res,
      200,
      "Your password has been reset successfully. Please log in with your new password.",
      {},
    );
  } catch (error) {
    next(error);
  }
};

export const customerChangePassword = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const customerId = res.locals.customerAuth?.customerId;

    if (!customerId) {
      throw new AppError("Authentication required", 401);
    }

    const { currentPassword, newPassword } = res.locals.validatedData
      .body as ChangeCustomerPasswordInput;

    await changeCustomerPassword({
      customerId,
      currentPassword,
      newPassword,
    });

    sendSuccess(
      res,
      200,
      "Your password has been changed successfully. Please log in again.",
      {},
    );
  } catch (error) {
    next(error);
  }
};

export const customerRequestEmailChange = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const customerId = res.locals.customerAuth?.customerId;
    const customerSessionId = res.locals.customerAuth?.sessionId;

    if (!customerId || !customerSessionId) {
      throw new AppError("Authentication required", 401);
    }

    const input = res.locals.validatedData
      .body as RequestCustomerEmailChangeInput;

    const grantToken = req.cookies?.sepy_google_reauth_grant;

    await requestCustomerEmailChange(
      customerId,
      customerSessionId,
      input,
      typeof grantToken === "string" ? grantToken : undefined,
    );

    res.clearCookie("sepy_google_reauth_grant", {
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/api/v1/auth/customer",
    });

    sendSuccess(
      res,
      202,
      "A verification link has been sent to your new email address.",
      {},
    );
  } catch (error) {
    next(error);
  }
};

export const customerVerifyEmailChange = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { token } = res.locals.validatedData
      .body as VerifyCustomerEmailChangeInput;

    await verifyCustomerEmailChange(token);

    sendSuccess(
      res,
      200,
      "Your email address has been changed successfully. Please log in again.",
      {},
    );
  } catch (error) {
    next(error);
  }
};
