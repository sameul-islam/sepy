import type { Request, Response, NextFunction } from "express";
import { deleteProduct } from "../services/product.service.js";
import { sendSuccess } from "../utils/apiResponse.js";

export const deleteProductController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const params = res.locals.validatedData.params as {
      id: string;
    };

    const result = await deleteProduct(params.id);

    sendSuccess(res, 200, "Product deleted successfully", result);
  } catch (error) {
    next(error);
  }
};
