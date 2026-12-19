import { Router } from "express";

import requireAdmin from "../middleware/requireAdmin.js";

import validate from "../middleware/validate.js";

import { runDatabaseIntegrityAuditController } from "../controllers/database-integrity-audit.controller.js";
import { previewDatabaseOrphansController } from "../controllers/database-orphan-preview.controller.js";

import { cleanupDatabaseOrphansController } from "../controllers/database-orphan-cleanup.controller.js";

import { getDatabaseMaintenanceHistoryController } from "../controllers/database-maintenance-history.controller.js";

import {
  databaseMaintenanceHistoryQuerySchema,
  orphanCleanupSchema,
} from "../schemas/database-maintenance.schema.js";

const router = Router();

// Every maintenance endpoint requires verified admin authentication.
router.use(requireAdmin);

// Read-only database integrity audit.
router.get("/integrity-audit", runDatabaseIntegrityAuditController);

// Read-only orphan cleanup preview.
router.get("/orphan-preview", previewDatabaseOrphansController);

// Read-only database maintenance history.
router.get(
  "/history",
  validate(databaseMaintenanceHistoryQuerySchema),
  getDatabaseMaintenanceHistoryController,
);

// Explicitly confirmed orphan cleanup.
router.post(
  "/orphan-cleanup",
  validate(orphanCleanupSchema),
  cleanupDatabaseOrphansController,
);

export default router;
