import { Router } from "express";

import requireAdmin from "../middleware/requireAdmin.js";
import validate from "../middleware/validate.js";

import {
  getStoreSettingsController,
  updateStoreSettingsController,
} from "../controllers/store-settings.controller.js";

import { updateStoreSettingsSchema } from "../schemas/store-settings.schema.js";

const router = Router();

router.use(requireAdmin);

router.get("/", getStoreSettingsController);

router.put(
  "/",
  validate(updateStoreSettingsSchema),
  updateStoreSettingsController,
);

export default router;
