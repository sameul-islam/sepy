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
} from "../controllers/customer-auth.controller.js";

import validate from "../middleware/validate.js";

import { adminLoginSchema } from "../schemas/auth.schema.js";

import {
  customerRegisterSchema,
  customerVerifyEmailSchema,
  customerResendVerificationSchema,
  customerLoginSchema,
} from "../schemas/customer-auth.schema.js";

import authRateLimiter from "../middleware/authRateLimiter.js";
import customerAuthRateLimiter from "../middleware/customerAuthRateLimiter.js";

import requireAdminOrigin from "../middleware/requireAdminOrigin.js";
import requireAdmin from "../middleware/requireAdmin.js";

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
router.post(
  "/customer/register",
  customerAuthRateLimiter,
  validate(customerRegisterSchema),
  customerRegister,
);

router.post(
  "/customer/login",
  customerAuthRateLimiter,
  validate(customerLoginSchema),
  customerLogin,
);

router.post(
  "/customer/verify-email",
  customerAuthRateLimiter,
  validate(customerVerifyEmailSchema),
  customerVerifyEmail,
);

router.post(
  "/customer/resend-verification",
  customerAuthRateLimiter,
  validate(customerResendVerificationSchema),
  customerResendVerification,
);

export default router;
