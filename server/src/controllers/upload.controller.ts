import type { Request, Response, NextFunction } from "express";
import { createProductImageUploadSignature } from "../services/cloudinary.service.js";
import { sendSuccess } from "../utils/apiResponse.js";

export const createUploadSignatureController = (
  _req: Request,
  res: Response,
  next: NextFunction,
): void => {
  try {
    const signature = createProductImageUploadSignature();

    sendSuccess(res, 200, "Upload signature generated successfully", signature);
  } catch (error) {
    next(error);
  }
};
