import { v2 as cloudinary } from "cloudinary";
import { randomUUID } from "node:crypto";
import { env } from "../config/env.js";

const UPLOAD_FOLDER = "sepy/products";

const cloudinaryConfig = {
  cloud_name: env.CLOUDINARY_CLOUD_NAME,
  api_key: env.CLOUDINARY_API_KEY,
  api_secret: env.CLOUDINARY_API_SECRET,
};

cloudinary.config(cloudinaryConfig);

export interface CloudinaryUploadSignature {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  publicId: string;
  signature: string;
  overwrite: false;
}

export const createProductImageUploadSignature =
  (): CloudinaryUploadSignature => {
    const timestamp = Math.floor(Date.now() / 1000);
    const publicId = randomUUID();

    const paramsToSign = {
      folder: UPLOAD_FOLDER,
      overwrite: false,
      public_id: publicId,
      timestamp,
    };

    const signature = cloudinary.utils.api_sign_request(
      paramsToSign,
      env.CLOUDINARY_API_SECRET,
    );

    return {
      cloudName: env.CLOUDINARY_CLOUD_NAME,
      apiKey: env.CLOUDINARY_API_KEY,
      timestamp,
      folder: UPLOAD_FOLDER,
      publicId,
      signature,
      overwrite: false,
    };
  };
