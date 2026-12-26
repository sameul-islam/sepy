import { Router } from "express";

import requireAdmin from "../middleware/requireAdmin.js";
import validate from "../middleware/validate.js";

import {
  getAdminOrdersController,
  getAdminOrderByIdController,
  updateAdminOrderVerificationController,
} from "../controllers/order-admin.controller.js";

import {
  adminOrderListSchema,
  adminOrderDetailsSchema,
} from "../schemas/order-admin.schema.js";

import { adminOrderVerificationSchema } from "../schemas/order-admin-action.schema.js";

const router = Router();

// All routes require admin authentication.
router.use(requireAdmin);

// Order list.
router.get("/", validate(adminOrderListSchema), getAdminOrdersController);

// Verify or fail an order.
// Keep this route before the order details route.
router.patch(
  "/:orderId/verification",
  validate(adminOrderVerificationSchema),
  updateAdminOrderVerificationController,
);

// Order details.
router.get(
  "/:orderId",
  validate(adminOrderDetailsSchema),
  getAdminOrderByIdController,
);

export default router;
