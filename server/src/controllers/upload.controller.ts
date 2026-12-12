import type { Request, Response, NextFunction } from "express";
import { createImageUploadSignature } from "../services/cloudinary.service.js";
import { enqueueCloudinaryCleanup } from "../services/cloudinary-cleanup-queue.service.js";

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

    await enqueueCloudinaryCleanup({
      purpose: body.purpose,
      publicId: body.publicId,
    });

    sendSuccess(res, 202, "Image cleanup task queued successfully", {
      queued: true,
      publicId: body.publicId,
    });
  } catch (error) {
    next(error);
  }
};
