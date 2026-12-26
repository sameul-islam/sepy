import { Router } from "express";

import optionalCustomer from "../middleware/optionalCustomer.js";
import validate from "../middleware/validate.js";

import { createOrderController } from "../controllers/order.controller.js";

import { createOrderSchema } from "../schemas/order.schema.js";

const router = Router();

router.post(
  "/",
  optionalCustomer,
  validate(createOrderSchema),
  createOrderController,
);

export default router;
