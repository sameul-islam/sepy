import type { Request, Response, NextFunction } from "express";

import Customer from "../models/Customer.js";
import AppError from "../utils/AppError.js";
import { sendSuccess } from "../utils/apiResponse.js";

import { updateCustomerProfile as updateCustomerProfileService } from "../services/customer-profile.service.js";

import CustomerIdentity from "../models/CustomerIdentity.js";

import type { UpdateCustomerProfileInput } from "../schemas/customer-profile.schema.js";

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
    }).select("_id name email status emailVerifiedAt createdAt +passwordHash");

    if (!customer) {
      throw new AppError("Customer account not found", 404);
    }

    const googleIdentity = await CustomerIdentity.exists({
      customerId: customer._id,
      provider: "google",
    });

    sendSuccess(res, 200, "Customer profile retrieved successfully", {
      customer: {
        id: customer._id.toString(),
        name: customer.name,
        email: customer.email,
        status: customer.status,
        emailVerifiedAt: customer.emailVerifiedAt,
        createdAt: customer.createdAt,

        authMethods: {
          password: Boolean(customer.passwordHash),
          google: Boolean(googleIdentity),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const updateCustomerProfile = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const customerId = res.locals.customerAuth?.customerId;

    if (!customerId) {
      throw new AppError("Authentication required", 401);
    }

    const { name } = res.locals.validatedData
      .body as UpdateCustomerProfileInput;

    const customer = await updateCustomerProfileService(customerId, {
      name,
    });

    sendSuccess(res, 200, "Customer profile updated successfully", {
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
