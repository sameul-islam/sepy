import { Router } from "express";
import requireAdmin from "../middleware/requireAdmin.js";
import { getAdminDashboardController } from "../controllers/admin-dashboard.controller.js";

const router = Router();

router.get("/summary", requireAdmin, getAdminDashboardController);

export default router;
