import mongoose from "mongoose";

import AppError from "../utils/AppError.js";
import Variant from "../models/Variant.js";
import Product from "../models/Product.js";
import {
  UpdateVariantRequestInput,
  CreateVariantRequestInput,
} from "../schemas/variant.schema.js";
import { syncProductSearchData } from "./product-search-sync.service.js";

import { assertValidProductColorGallery } from "../utils/product-color-gallery.js";

import { MAX_PRODUCT_VARIANTS } from "../constants/product-limits.js";

export const updateVariant = async (
  variantId: string,
  input: UpdateVariantRequestInput,
) => {
  if (!mongoose.isValidObjectId(variantId)) {
    throw new AppError("Invalid variant ID", 400);
  }

  const session = await Product.startSession();

  try {
    const result = await session.withTransaction(async () => {
      const existingVariant = await Variant.findById(variantId)
        .session(session)
        .lean();

      if (!existingVariant) {
        throw new AppError("Variant not found", 404);
      }

      const product = await Product.findById(existingVariant.product)
        .select("status images")
        .session(session)
        .lean();

      if (!product) {
        throw new AppError("Product not found", 404);
      }

      const existingVariants = await Variant.find({
        product: existingVariant.product,
      })
        .select("_id color isActive")
        .session(session)
        .lean();

      const nextVariants = existingVariants.map((variant) => {
        if (variant._id.toString() !== existingVariant._id.toString()) {
          return variant;
        }

        return {
          ...variant,
          color: input.color !== undefined ? input.color : variant.color,
          isActive:
            input.isActive !== undefined ? input.isActive : variant.isActive,
        };
      });

      if (product.status === "active") {
        assertValidProductColorGallery(product.images, nextVariants);
      }

      if (input.isActive === false && existingVariant.isActive) {
        if (product.status === "active") {
          await Product.updateOne(
            { _id: existingVariant.product },
            {
              $inc: {
                variantMutationVersion: 1,
              },
            },
            { session },
          );

          const anotherActiveVariant = await Variant.exists({
            product: existingVariant.product,
            isActive: true,
            _id: { $ne: existingVariant._id },
          }).session(session);

          if (!anotherActiveVariant) {
            throw new AppError(
              "An active product must have at least one active variant",
              400,
            );
          }
        }
      }

      const updates: Record<string, unknown> = { ...input };

      const nextPrice =
        input.price !== undefined ? input.price : existingVariant.price;

      const nextCompareAtPrice =
        input.compareAtPrice !== undefined
          ? input.compareAtPrice
          : existingVariant.compareAtPrice;

      if (nextCompareAtPrice != null && nextCompareAtPrice <= nextPrice) {
        throw new AppError(
          "Compare-at price must be greater than the selling price",
          400,
        );
      }

      const updatedVariant = await Variant.findByIdAndUpdate(
        variantId,
        { $set: updates },
        {
          returnDocument: "after",
          runValidators: true,
          session,
        },
      ).lean();

      if (!updatedVariant) {
        throw new AppError("Variant not found", 404);
      }

      await syncProductSearchData(existingVariant.product, { session });

      return updatedVariant;
    });

    if (!result) {
      throw new AppError("Unable to update variant", 500);
    }

    return result;
  } finally {
    await session.endSession();
  }
};

export const createVariant = async (input: CreateVariantRequestInput) => {
  const session = await Product.startSession();

  try {
    const result = await session.withTransaction(async () => {
      const product = await Product.findById(input.product)
        .select("_id status images")
        .session(session)
        .lean();

      if (!product) {
        throw new AppError("Product not found", 404);
      }

      // Serialize variant mutations for this product and enforce its limit.
      await Product.updateOne(
        { _id: product._id },
        {
          $inc: {
            variantMutationVersion: 1,
          },
        },
        { session },
      );

      const existingVariantCount = await Variant.countDocuments({
        product: product._id,
      }).session(session);

      if (existingVariantCount >= MAX_PRODUCT_VARIANTS) {
        throw new AppError(
          `A product cannot have more than ${MAX_PRODUCT_VARIANTS} variants`,
          400,
        );
      }

      if (product.status === "active") {
        const existingVariants = await Variant.find({
          product: product._id,
        })
          .select("color isActive")
          .session(session)
          .lean();

        assertValidProductColorGallery(product.images, [
          ...existingVariants,
          {
            color: input.color,
            isActive: true,
          },
        ]);
      }

      const [variant] = await Variant.create(
        [
          {
            product: product._id,
            sku: input.sku,
            size: input.size,
            color: input.color,
            price: input.price,
            costPrice: input.costPrice,
            compareAtPrice: input.compareAtPrice,
            weightGrams: input.weightGrams,
            stock: input.stock,
            isActive: true,
          },
        ],
        { session },
      );

      await syncProductSearchData(product._id, { session });

      return variant.toObject();
    });

    if (!result) {
      throw new AppError("Unable to create variant", 500);
    }

    return result;
  } finally {
    await session.endSession();
  }
};
