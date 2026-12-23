import { Router } from "express";

import requireAdmin from "../middleware/requireAdmin.js";
import validate from "../middleware/validate.js";

import {
  getAdminGeographyController,
  updateGeographyController,
} from "../controllers/admin-geography.controller.js";

import {
  adminGeographyListSchema,
  updateGeographySchema,
} from "../schemas/admin-geography.schema.js";

const router = Router();

router.use(requireAdmin);

router.get(
  "/",
  validate(adminGeographyListSchema),
  getAdminGeographyController,
);

router.patch(
  "/:code",
  validate(updateGeographySchema),
  updateGeographyController,
);

export default router;
