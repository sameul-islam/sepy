import type { Request, Response, NextFunction } from "express";

import Customer from "../models/Customer.js";
import AppError from "../utils/AppError.js";
import { sendSuccess } from "../utils/apiResponse.js";

export const getCustomerProfile = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const customerId = res.locals.customerAuth?.customerId;

    if (!customerId) {
      throw new AppError("Authentication required", 401);
    }

    const customer = await Customer.findOne({
      _id: customerId,
      status: "active",
    }).select("_id name email status emailVerifiedAt createdAt");

    if (!customer) {
      throw new AppError("Customer account not found", 404);
    }

    sendSuccess(res, 200, "Customer profile retrieved successfully", {
      customer: {
        id: customer._id.toString(),
        name: customer.name,
        email: customer.email,
        status: customer.status,
        emailVerifiedAt: customer.emailVerifiedAt,
        createdAt: customer.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
};
