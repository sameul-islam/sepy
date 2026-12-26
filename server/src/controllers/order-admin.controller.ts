import type { Request, Response, NextFunction } from "express";

import {
  getAdminOrders,
  getAdminOrderById,
  updateAdminOrderVerification,
} from "../services/order-admin.service.js";

import type {
  AdminOrderListQuery,
  AdminOrderDetailsParams,
} from "../schemas/order-admin.schema.js";

import type {
  AdminOrderVerificationInput,
  AdminOrderVerificationParams,
} from "../schemas/order-admin-action.schema.js";

import { sendSuccess } from "../utils/apiResponse.js";

// 1. Get paginated admin order list.
export const getAdminOrdersController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { query } = res.locals.validatedData as {
      query: AdminOrderListQuery;
    };

    const result = await getAdminOrders(query);

    sendSuccess(res, 200, "Orders retrieved successfully", result);
  } catch (error) {
    next(error);
  }
};

// 2. Get a single order's details.
export const getAdminOrderByIdController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { params } = res.locals.validatedData as {
      params: AdminOrderDetailsParams;
    };

    const order = await getAdminOrderById(params);

    sendSuccess(res, 200, "Order retrieved successfully", order);
  } catch (error) {
    next(error);
  }
};

// 3. Verify or fail an order.
export const updateAdminOrderVerificationController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { body, params } = res.locals.validatedData as {
      body: AdminOrderVerificationInput;
      params: AdminOrderVerificationParams;
    };

    const adminId = res.locals.adminId as string;

    const result = await updateAdminOrderVerification(params, adminId, body);

    const message =
      body.outcome === "verified"
        ? "Order verified and confirmed successfully"
        : "Order verification failed and order cancelled successfully";

    sendSuccess(res, 200, message, result);
  } catch (error) {
    next(error);
  }
};
