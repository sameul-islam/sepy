import { Router } from "express";

import requireAdmin from "../middleware/requireAdmin.js";
import validate from "../middleware/validate.js";

import {
  createShippingZoneController,
  getShippingZonesController,
  getShippingZoneByIdController,
  updateShippingZoneController,
} from "../controllers/shipping-zone.controller.js";

import {
  createShippingZoneSchema,
  listShippingZonesSchema,
  updateShippingZoneSchema,
} from "../schemas/shipping-zone.schema.js";

const router = Router();

router.use(requireAdmin);

router.get("/", validate(listShippingZonesSchema), getShippingZonesController);

router.post(
  "/",
  validate(createShippingZoneSchema),
  createShippingZoneController,
);

router.get(
  "/:zoneId",
  validate(
    updateShippingZoneSchema.pick({
      params: true,
    }),
  ),
  getShippingZoneByIdController,
);

router.patch(
  "/:zoneId",
  validate(updateShippingZoneSchema),
  updateShippingZoneController,
);

export default router;
