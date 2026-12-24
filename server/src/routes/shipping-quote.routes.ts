import { Router } from "express";

import validate from "../middleware/validate.js";

import { createShippingQuoteController } from "../controllers/shipping-quote.controller.js";

import { createShippingQuoteSchema } from "../schemas/shipping-quote.schema.js";

const router = Router();

router.post(
  "/quote",
  validate(createShippingQuoteSchema),
  createShippingQuoteController,
);

export default router;
