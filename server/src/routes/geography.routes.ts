import { Router } from "express";

import validate from "../middleware/validate.js";

import {
  getDivisionsController,
  getDistrictsController,
  getAreasController,
} from "../controllers/geography.controller.js";

import {
  getDistrictsSchema,
  getAreasSchema,
} from "../schemas/geography.schema.js";

const router = Router();

router.get("/divisions", getDivisionsController);

router.get("/districts", validate(getDistrictsSchema), getDistrictsController);

router.get("/areas", validate(getAreasSchema), getAreasController);

export default router;
