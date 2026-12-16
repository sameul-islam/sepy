import type { Request, Response, NextFunction } from "express";

import { registerCustomer } from "../services/customer-auth.service.js";
import { verifyCustomerEmail } from "../services/customer-email-verification.service.js";

import { resendCustomerVerificationEmail } from "../services/customer-resend-verification.service.js";

import type {
  CustomerRegisterInput,
  CustomerVerifyEmailInput,
  CustomerResendVerificationInput,
  CustomerLoginInput,
} from "../schemas/customer-auth.schema.js";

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
