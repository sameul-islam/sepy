import { Router } from "express";

import { adminLogin } from "../controllers/admin-auth.controller.js";

import {
  refreshAdminSession,
  logoutAdmin,
  verifyAdminSession,
} from "../controllers/admin-session.controller.js";

import {
  customerRegister,
  customerVerifyEmail,
  customerResendVerification,
  customerLogin,
  customerForgotPassword,
  customerResetPassword,
  customerChangePassword,
  customerRequestEmailChange,
  customerVerifyEmailChange,
} from "../controllers/customer-auth.controller.js";

import {
  refreshCustomerSession,
  logoutCustomer,
} from "../controllers/customer-session.controller.js";

import {
  getCustomerProfile,
  updateCustomerProfile,
} from "../controllers/customer-profile.controller.js";

import { startGoogleOAuth } from "../controllers/google-oauth.controller.js";

import { startGoogleReauthentication } from "../controllers/google-reauth.controller.js";

import { googleOAuthCallback } from "../controllers/google-oauth-callback.controller.js";

import { customerCreatePassword } from "../controllers/customer-password-creation.controller.js";

import validate from "../middleware/validate.js";

import { adminLoginSchema } from "../schemas/auth.schema.js";

import {
  customerRegisterSchema,
  customerVerifyEmailSchema,
  customerResendVerificationSchema,
  customerLoginSchema,
  customerForgotPasswordSchema,
  customerResetPasswordSchema,
} from "../schemas/customer-auth.schema.js";

import { updateCustomerProfileSchema } from "../schemas/customer-profile.schema.js";

import {
  changeCustomerPasswordSchema,
  createCustomerPasswordSchema,
} from "../schemas/customer-password.schema.js";

import {
  requestCustomerEmailChangeSchema,
  verifyCustomerEmailChangeSchema,
} from "../schemas/customer-email-change.schema.js";

import authRateLimiter from "../middleware/authRateLimiter.js";
import {
  customerRegistrationRateLimiter,
  customerLoginRateLimiter,
  customerVerificationRateLimiter,
  customerResendVerificationRateLimiter,
  customerRefreshRateLimiter,
  customerForgotPasswordRateLimiter,
  customerResetPasswordRateLimiter,
  customerChangePasswordRateLimiter,
  customerEmailChangeRequestRateLimiter,
  customerEmailChangeVerificationRateLimiter,
  customerGoogleOAuthRateLimiter,
  customerGoogleReauthenticationRateLimiter,
  customerCreatePasswordRateLimiter,
} from "../middleware/customerAuthRateLimiter.js";

import requireAdminOrigin from "../middleware/requireAdminOrigin.js";
import requireAdmin from "../middleware/requireAdmin.js";

import requireCustomerOrigin from "../middleware/requireCustomerOrigin.js";
import requireCustomer from "../middleware/requireCustomer.js";

const router = Router();

// Admin authentication
router.get("/admin/session", requireAdmin, verifyAdminSession);

router.post(
  "/admin/login",
  requireAdminOrigin,
  authRateLimiter,
  validate(adminLoginSchema),
  adminLogin,
);

router.post("/admin/refresh", requireAdminOrigin, refreshAdminSession);

router.post("/admin/logout", requireAdminOrigin, logoutAdmin);

// Customer authentication
router.get("/customer/me", requireCustomer, getCustomerProfile);

router.patch(
  "/customer/me",
  requireCustomerOrigin,
  requireCustomer,
  validate(updateCustomerProfileSchema),
  updateCustomerProfile,
);

router.post(
  "/customer/change-password",
  requireCustomerOrigin,
  requireCustomer,
  customerChangePasswordRateLimiter,
  validate(changeCustomerPasswordSchema),
  customerChangePassword,
);

router.post(
  "/customer/create-password",
  requireCustomerOrigin,
  requireCustomer,
  customerCreatePasswordRateLimiter,
  validate(createCustomerPasswordSchema),
  customerCreatePassword,
);

router.post(
  "/customer/change-email",
  requireCustomerOrigin,
  requireCustomer,
  customerEmailChangeRequestRateLimiter,
  validate(requestCustomerEmailChangeSchema),
  customerRequestEmailChange,
);

router.post(
  "/customer/verify-email-change",
  requireCustomerOrigin,
  customerEmailChangeVerificationRateLimiter,
  validate(verifyCustomerEmailChangeSchema),
  customerVerifyEmailChange,
);

router.post(
  "/customer/register",
  requireCustomerOrigin,
  customerRegistrationRateLimiter,
  validate(customerRegisterSchema),
  customerRegister,
);

router.post(
  "/customer/login",
  requireCustomerOrigin,
  customerLoginRateLimiter,
  validate(customerLoginSchema),
  customerLogin,
);

router.post(
  "/customer/verify-email",
  requireCustomerOrigin,
  customerVerificationRateLimiter,
  validate(customerVerifyEmailSchema),
  customerVerifyEmail,
);

router.post(
  "/customer/resend-verification",
  requireCustomerOrigin,
  customerResendVerificationRateLimiter,
  validate(customerResendVerificationSchema),
  customerResendVerification,
);

router.post(
  "/customer/forgot-password",
  requireCustomerOrigin,
  customerForgotPasswordRateLimiter,
  validate(customerForgotPasswordSchema),
  customerForgotPassword,
);

router.post(
  "/customer/reset-password",
  requireCustomerOrigin,
  customerResetPasswordRateLimiter,
  validate(customerResetPasswordSchema),
  customerResetPassword,
);

router.post(
  "/customer/refresh",
  requireCustomerOrigin,
  customerRefreshRateLimiter,
  refreshCustomerSession,
);

// Google customer authentication

router.post(
  "/customer/google/reauth/start",
  requireCustomerOrigin,
  requireCustomer,
  customerGoogleReauthenticationRateLimiter,
  startGoogleReauthentication,
);

router.get(
  "/customer/google",
  customerGoogleOAuthRateLimiter,
  startGoogleOAuth,
);

router.get("/customer/google/callback", googleOAuthCallback);

router.post("/customer/logout", requireCustomerOrigin, logoutCustomer);

export default router;
