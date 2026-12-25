import { Router } from "express";

import requireAdmin from "../middleware/requireAdmin.js";
import validate from "../middleware/validate.js";

import {
  createPromotionController,
  getPromotionsController,
  getPromotionByIdController,
  updatePromotionController,
} from "../controllers/promotion.controller.js";

import {
  createPromotionSchema,
  listPromotionsSchema,
  getPromotionSchema,
  updatePromotionSchema,
} from "../schemas/promotion.schema.js";

const router = Router();

router.use(requireAdmin);

router.get("/", validate(listPromotionsSchema), getPromotionsController);

router.post("/", validate(createPromotionSchema), createPromotionController);

router.get(
  "/:promotionId",
  validate(getPromotionSchema),
  getPromotionByIdController,
);

router.patch(
  "/:promotionId",
  validate(updatePromotionSchema),
  updatePromotionController,
);

export default router;
