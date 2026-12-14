import { Router } from "express";

import {
  getActivitiesController,
  getAdminActivitiesController,
  createActivityController,
  updateActivityController,
  deactivateActivityController,
  deleteActivityController,
  getActivityUsageController,
  getHomepageActivitiesController,
  getAdminHomepageActivitiesController,
  updateHomepageActivitiesController,
} from "../controllers/activity.controller.js";

import requireAdmin from "../middleware/requireAdmin.js";
import validate from "../middleware/validate.js";

import {
  createActivitySchema,
  updateActivitySchema,
  activityIdSchema,
  publicActivityListSchema,
  adminActivityListSchema,
  homepageActivityConfigSchema,
  homepageActivitiesQuerySchema,
  adminHomepageActivitiesQuerySchema,
} from "../schemas/activity.schema.js";

const router = Router();

router.get(
  "/homepage/admin",
  requireAdmin,
  validate(adminHomepageActivitiesQuerySchema),
  getAdminHomepageActivitiesController,
);

router.get(
  "/homepage",
  validate(homepageActivitiesQuerySchema),
  getHomepageActivitiesController,
);

router.put(
  "/homepage",
  requireAdmin,
  validate(homepageActivityConfigSchema),
  updateHomepageActivitiesController,
);

// Admin routes must be registered before the public root route.
router.get(
  "/admin",
  requireAdmin,
  validate(adminActivityListSchema),
  getAdminActivitiesController,
);

router.post(
  "/admin",
  requireAdmin,
  validate(createActivitySchema),
  createActivityController,
);

router.get(
  "/admin/:id/usage",
  requireAdmin,
  validate(activityIdSchema),
  getActivityUsageController,
);

router.delete(
  "/admin/:id",
  requireAdmin,
  validate(activityIdSchema),
  deleteActivityController,
);

router.patch(
  "/admin/:id",
  requireAdmin,
  validate(updateActivitySchema),
  updateActivityController,
);

router.post(
  "/admin/:id/deactivate",
  requireAdmin,
  validate(activityIdSchema),
  deactivateActivityController,
);

// Public route: active activities only.
router.get("/", validate(publicActivityListSchema), getActivitiesController);

export default router;
