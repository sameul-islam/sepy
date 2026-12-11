import type { Request, Response, NextFunction } from "express";
import { createImageUploadSignature } from "../services/cloudinary.service.js";
import type { CreateUploadSignatureInput } from "../schemas/upload.schema.js";
import { sendSuccess } from "../utils/apiResponse.js";

export const createUploadSignatureController = (
  _req: Request,
  res: Response,
  next: NextFunction,
): void => {
  try {
    const { body } = res.locals.validatedData as {
      body: CreateUploadSignatureInput;
    };

    const signature = createImageUploadSignature(body.purpose);

    sendSuccess(res, 200, "Upload signature generated successfully", signature);
  } catch (error) {
    next(error);
  }
};