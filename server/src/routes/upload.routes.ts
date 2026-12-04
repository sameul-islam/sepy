import { Router } from "express";
import requireAdmin from "../middleware/requireAdmin.js";
import requireAdminOrigin from "../middleware/requireAdminOrigin.js";
import uploadRateLimiter from "../middleware/uploadRateLimiter.js";
import validate from "../middleware/validate.js";
import { createUploadSignatureController } from "../controllers/upload.controller.js";
import { createUploadSignatureSchema } from "../schemas/upload.schema.js";

const router = Router();

router.post(
  "/signature",
  requireAdminOrigin,
  requireAdmin,
  uploadRateLimiter,
  validate(createUploadSignatureSchema),
  createUploadSignatureController,
);

export default router;