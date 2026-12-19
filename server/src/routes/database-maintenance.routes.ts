import { Router } from "express";

import requireAdmin from "../middleware/requireAdmin.js";

import { runDatabaseIntegrityAuditController } from "../controllers/database-integrity-audit.controller.js";

const router = Router();

// Every maintenance endpoint requires verified admin authentication.
router.use(requireAdmin);

// Read-only database integrity audit.
router.get("/integrity-audit", runDatabaseIntegrityAuditController);

export default router;
