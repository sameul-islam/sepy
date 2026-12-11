import express, { Router } from "express";
import {
  getProducts,
  getFeaturedProductsController,
  getProductSearchSuggestionsController,
  getAdminProductsController,
} from "../controllers/product.controller.js";
import validate from "../middleware/validate.js";
import { getProductBySlug } from "../controllers/product-details.controller.js";
import { createProductController } from "../controllers/create-product.controller.js";
import { updateProductController } from "../controllers/update-product.controller.js";
import { getAdminProductByIdController } from "../controllers/admin-product-details.controller.js";
import { deleteProductController } from "../controllers/delete-product.controller.js";
import {
  productSlugParamsSchema,
  productIdParamsSchema,
  createProductSchema,
  updateProductSchema,
  productListQuerySchema,
  productSearchSuggestionsQuerySchema,
  adminProductListQuerySchema,
} from "../schemas/product.schema.js";
import requireAdmin from "../middleware/requireAdmin.js";

import { z } from "zod";

const router = Router();

const productSearchSuggestionsSchema = z
  .object({
    body: z.object({}).strict().default({}),
    params: z.object({}).strict(),
    query: productSearchSuggestionsQuerySchema,
  })
  .strict();

const listProductsSchema = z
  .object({
    body: z.object({}).strict().default({}),
    params: z.object({}).strict(),
    query: productListQuerySchema,
  })
  .strict();

const listAdminProductsSchema = z
  .object({
    body: z.object({}).strict().default({}),
    params: z.object({}).strict(),
    query: adminProductListQuerySchema,
  })
  .strict();

const getProductBySlugSchema = z
  .object({
    body: z.object({}).strict().default({}),
    params: productSlugParamsSchema,
    query: z.object({}).strict(),
  })
  .strict();

const getAdminProductByIdSchema = z
  .object({
    body: z.object({}).strict().default({}),
    params: productIdParamsSchema,
    query: z.object({}).strict(),
  })
  .strict();

const updateProductRequestSchema = z
  .object({
    body: updateProductSchema.shape.body,
    params: productIdParamsSchema,
    query: z.object({}).strict(),
  })
  .strict();

router.get(
  "/search/suggestions",
  validate(productSearchSuggestionsSchema),
  getProductSearchSuggestionsController,
);
router.get("/", validate(listProductsSchema), getProducts);
router.get("/featured", getFeaturedProductsController);
router.get(
  "/admin",
  requireAdmin,
  validate(listAdminProductsSchema),
  getAdminProductsController,
);
router.get(
  "/admin/:id",
  requireAdmin,
  validate(getAdminProductByIdSchema),
  getAdminProductByIdController,
);
router.get("/:slug", validate(getProductBySlugSchema), getProductBySlug);

router.delete(
  "/:id",
  requireAdmin,
  validate(
    z
      .object({
        body: z.object({}).strict().default({}),
        params: productIdParamsSchema,
        query: z.object({}).strict(),
      })
      .strict(),
  ),
  deleteProductController,
);

router.patch(
  "/:id",
  requireAdmin,
  validate(updateProductRequestSchema),
  updateProductController,
);
router.post(
  "/",
  requireAdmin,
  express.json({ limit: "2mb" }),
  validate(createProductSchema),
  createProductController,
);

export default router;
