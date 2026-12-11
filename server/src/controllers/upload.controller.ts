import type { Request, Response, NextFunction } from "express";
import {
  createImageUploadSignature,
  deleteUnusedImageAsset,
} from "../services/cloudinary.service.js";

import type {
  CreateUploadSignatureInput,
  DeleteImageAssetInput,
} from "../schemas/upload.schema.js";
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

export const deleteImageAssetController = async (
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { body } = res.locals.validatedData as {
      body: DeleteImageAssetInput;
    };

    const result = await deleteUnusedImageAsset(body.purpose, body.publicId);

    sendSuccess(
      res,
      200,
      result.deleted
        ? "Image deleted successfully"
        : "Image was already deleted",
      result,
    );
  } catch (error) {
    next(error);
  }
};
