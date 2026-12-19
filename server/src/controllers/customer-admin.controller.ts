import type { Request, Response, NextFunction } from "express";

import {
  getAdminCustomers,
  getAdminCustomerById,
  updateAdminCustomerStatus,
} from "../services/customer-admin.service.js";

import { deleteAdminCustomer } from "../services/customer-deletion.service.js";

import type {
  AdminCustomerListQuery,
  AdminUpdateCustomerStatusInput,
} from "../schemas/customer-admin.schema.js";

import { sendSuccess } from "../utils/apiResponse.js";

// 1. Get paginated customer list.
export const getAdminCustomersController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { query } = res.locals.validatedData as {
      query: AdminCustomerListQuery;
    };

    const result = await getAdminCustomers(query);

    sendSuccess(res, 200, "Customers retrieved successfully", result);
  } catch (error) {
    next(error);
  }
};

// 2. Get a single customer's details.
export const getAdminCustomerByIdController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { params } = res.locals.validatedData as {
      params: { id: string };
    };

    const customer = await getAdminCustomerById(params.id);

    sendSuccess(res, 200, "Customer retrieved successfully", customer);
  } catch (error) {
    next(error);
  }
};

// 3. Update customer status.
export const updateAdminCustomerStatusController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { body, params } = res.locals.validatedData as {
      body: AdminUpdateCustomerStatusInput;
      params: { id: string };
    };

    const adminId = res.locals.adminId as string;

    const result = await updateAdminCustomerStatus(params.id, adminId, body);

    sendSuccess(res, 200, "Customer status updated successfully", result);
  } catch (error) {
    next(error);
  }
};

export const deleteAdminCustomerController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { params } = res.locals.validatedData as {
      params: { id: string };
    };

    const adminId = res.locals.adminId as string;

    const result = await deleteAdminCustomer(params.id, adminId);

    sendSuccess(
      res,
      200,
      "Customer and related records deleted successfully",
      result,
    );
  } catch (error) {
    next(error);
  }
};
