import type { Request, Response, NextFunction } from "express";

import { createShippingQuote } from "../services/shipping-quote.service.js";

import type { CreateShippingQuoteInput } from "../schemas/shipping-quote.schema.js";

import { sendSuccess } from "../utils/apiResponse.js";

export const createShippingQuoteController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { body } = res.locals.validatedData as {
      body: CreateShippingQuoteInput;
    };

    const quote = await createShippingQuote(body);

    sendSuccess(res, 200, "Shipping quote calculated successfully", quote);
  } catch (error) {
    next(error);
  }
};
