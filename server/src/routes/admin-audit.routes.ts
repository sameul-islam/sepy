import { Router } from "express";

import requireAdmin from "../middleware/requireAdmin.js";
import validate from "../middleware/validate.js";

import { adminAuditListQuerySchema } from "../schemas/admin-audit.schema.js";

import { getAdminAuditLogsController } from "../controllers/admin-audit.controller.js";

const router = Router();

// All audit routes require verified admin authentication.
router.use(requireAdmin);

// Get paginated audit history.
router.get(
  "/",
  validate(adminAuditListQuerySchema),
  getAdminAuditLogsController,
);

export default router;
