import { Router } from "express";

import {
  getAdminCustomersController,
  getAdminCustomerByIdController,
  updateAdminCustomerStatusController,
} from "../controllers/customer-admin.controller.js";

import requireAdmin from "../middleware/requireAdmin.js";
import validate from "../middleware/validate.js";

import {
  adminCustomerListQuerySchema,
  adminCustomerIdParamsSchema,
  adminUpdateCustomerStatusSchema,
} from "../schemas/customer-admin.schema.js";

const router = Router();

// All routes in this router require admin authentication.
router.use(requireAdmin);

// Customer list.
router.get(
  "/",
  validate(adminCustomerListQuerySchema),
  getAdminCustomersController,
);

// Update customer status.
router.patch(
  "/:id/status",
  validate(adminUpdateCustomerStatusSchema),
  updateAdminCustomerStatusController,
);

// Customer details.
router.get(
  "/:id",
  validate(adminCustomerIdParamsSchema),
  getAdminCustomerByIdController,
);

export default router;
