import type { Request, Response, NextFunction } from "express";

import {
  createShippingZone,
  getShippingZones,
  getShippingZoneById,
  updateShippingZone,
} from "../services/shipping-zone.service.js";

import type {
  CreateShippingZoneInput,
  ListShippingZonesQuery,
  UpdateShippingZoneInput,
} from "../schemas/shipping-zone.schema.js";

import { sendSuccess } from "../utils/apiResponse.js";

export const createShippingZoneController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { body } = res.locals.validatedData as {
      body: CreateShippingZoneInput;
    };

    const adminId = res.locals.adminId as string;

    const zone = await createShippingZone(body, adminId);

    sendSuccess(res, 201, "Shipping zone created successfully", zone);
  } catch (error) {
    next(error);
  }
};

export const getShippingZonesController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { query } = res.locals.validatedData as {
      query: ListShippingZonesQuery;
    };

    const result = await getShippingZones(query);

    sendSuccess(res, 200, "Shipping zones retrieved successfully", result);
  } catch (error) {
    next(error);
  }
};

export const getShippingZoneByIdController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { params } = res.locals.validatedData as {
      params: { zoneId: string };
    };

    const zone = await getShippingZoneById(params.zoneId);

    sendSuccess(res, 200, "Shipping zone retrieved successfully", zone);
  } catch (error) {
    next(error);
  }
};

export const updateShippingZoneController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { body, params } = res.locals.validatedData as {
      body: UpdateShippingZoneInput;
      params: { zoneId: string };
    };

    const adminId = res.locals.adminId as string;

    const zone = await updateShippingZone(params.zoneId, body, adminId);

    sendSuccess(res, 200, "Shipping zone updated successfully", zone);
  } catch (error) {
    next(error);
  }
};
