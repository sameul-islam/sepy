import type { Request, Response, NextFunction } from "express";

import {
  createPromotion,
  getPromotions,
  getPromotionById,
  updatePromotion,
} from "../services/promotion.service.js";

import type {
  CreatePromotionInput,
  ListPromotionsQuery,
  UpdatePromotionInput,
} from "../schemas/promotion.schema.js";

import { sendSuccess } from "../utils/apiResponse.js";

export const createPromotionController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { body } = res.locals.validatedData as {
      body: CreatePromotionInput;
    };

    const adminId = res.locals.adminId as string;

    const promotion = await createPromotion(body, adminId);

    sendSuccess(res, 201, "Promotion created successfully", promotion);
  } catch (error) {
    next(error);
  }
};

export const getPromotionsController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { query } = res.locals.validatedData as {
      query: ListPromotionsQuery;
    };

    const result = await getPromotions(query);

    sendSuccess(res, 200, "Promotions retrieved successfully", result);
  } catch (error) {
    next(error);
  }
};

export const getPromotionByIdController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { params } = res.locals.validatedData as {
      params: { promotionId: string };
    };

    const promotion = await getPromotionById(params.promotionId);

    sendSuccess(res, 200, "Promotion retrieved successfully", promotion);
  } catch (error) {
    next(error);
  }
};

export const updatePromotionController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { body, params } = res.locals.validatedData as {
      body: UpdatePromotionInput;
      params: { promotionId: string };
    };

    const adminId = res.locals.adminId as string;

    const promotion = await updatePromotion(params.promotionId, body, adminId);

    sendSuccess(res, 200, "Promotion updated successfully", promotion);
  } catch (error) {
    next(error);
  }
};
