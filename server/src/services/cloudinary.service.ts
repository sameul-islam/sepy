import { v2 as cloudinary } from "cloudinary";
import { randomUUID } from "node:crypto";
import { env } from "../config/env.js";
import AppError from "../utils/AppError.js";

import Product from "../models/Product.js";
import Category from "../models/Category.js";
import Activity from "../models/Activity.js";

const UPLOAD_FOLDERS = {
  product: "sepy/products",
  category: "sepy/categories",
  activity: "sepy/activities",
} as const;

export type UploadPurpose = keyof typeof UPLOAD_FOLDERS;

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

export const createImageUploadSignature = (
  purpose: UploadPurpose,
): CloudinaryUploadSignature => {
  const timestamp = Math.floor(Date.now() / 1000);
  const publicId = randomUUID();
  const folder = UPLOAD_FOLDERS[purpose];

  const paramsToSign = {
    folder,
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
    folder,
    publicId,
    signature,
    overwrite: false,
  };
};

const MAX_PRODUCT_IMAGE_SIZE = 10 * 1024 * 1024;

const ALLOWED_IMAGE_FORMATS = new Set(["jpg", "jpeg", "png", "webp"]);

const PRODUCT_IMAGE_PUBLIC_ID_PATTERN =
  /^sepy\/products\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface ProductImageAssetInput {
  url: string;
  publicId?: string;
  width?: number;
  height?: number;
}

export const verifyProductImageAssets = async (
  images: readonly ProductImageAssetInput[],
): Promise<void> => {
  for (const image of images) {
    const imageUrl = new URL(image.url);

    // Allow external image URLs without Cloudinary metadata.
    // Cloudinary URLs must always include a verifiable publicId.
    if (!image.publicId) {
      if (imageUrl.hostname === "res.cloudinary.com") {
        throw new AppError(
          "Cloudinary images must include their public ID.",
          400,
        );
      }

      continue;
    }

    if (
      !PRODUCT_IMAGE_PUBLIC_ID_PATTERN.test(image.publicId) ||
      imageUrl.protocol !== "https:" ||
      imageUrl.hostname !== "res.cloudinary.com"
    ) {
      throw new AppError("Invalid product image asset reference.", 400);
    }

    let asset;

    try {
      asset = await cloudinary.api.resource(image.publicId, {
        resource_type: "image",
      });
    } catch (error) {
      const cloudinaryStatus =
        typeof error === "object" && error !== null && "http_code" in error
          ? error.http_code
          : undefined;

      throw new AppError(
        "Unable to verify the product image with Cloudinary.",
        cloudinaryStatus === 404 ? 400 : 502,
      );
    }

    if (
      asset.resource_type !== "image" ||
      asset.public_id !== image.publicId ||
      asset.secure_url !== image.url ||
      !Number.isSafeInteger(asset.width) ||
      asset.width !== image.width ||
      !Number.isSafeInteger(asset.height) ||
      asset.height !== image.height ||
      !Number.isSafeInteger(asset.bytes) ||
      asset.bytes <= 0 ||
      asset.bytes > MAX_PRODUCT_IMAGE_SIZE ||
      typeof asset.format !== "string" ||
      !ALLOWED_IMAGE_FORMATS.has(asset.format.toLowerCase())
    ) {
      throw new AppError("Product image verification failed.", 400);
    }
  }
};

export interface ActivityImageAssetInput {
  url: string;
  publicId: string;
  width: number;
  height: number;
}

const ACTIVITY_IMAGE_PUBLIC_ID_PATTERN =
  /^sepy\/activities\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const verifyActivityImageAsset = async (
  image: ActivityImageAssetInput,
): Promise<void> => {
  const imageUrl = new URL(image.url);

  if (
    !ACTIVITY_IMAGE_PUBLIC_ID_PATTERN.test(image.publicId) ||
    imageUrl.protocol !== "https:" ||
    imageUrl.hostname !== "res.cloudinary.com"
  ) {
    throw new AppError("Invalid activity image asset reference.", 400);
  }

  let asset;

  try {
    asset = await cloudinary.api.resource(image.publicId, {
      resource_type: "image",
    });
  } catch (error) {
    const cloudinaryStatus =
      typeof error === "object" && error !== null && "http_code" in error
        ? error.http_code
        : undefined;

    throw new AppError(
      "Unable to verify the activity image with Cloudinary.",
      cloudinaryStatus === 404 ? 400 : 502,
    );
  }

  if (
    asset.resource_type !== "image" ||
    asset.public_id !== image.publicId ||
    asset.secure_url !== image.url ||
    !Number.isSafeInteger(asset.width) ||
    asset.width !== image.width ||
    !Number.isSafeInteger(asset.height) ||
    asset.height !== image.height ||
    !Number.isSafeInteger(asset.bytes) ||
    asset.bytes <= 0 ||
    asset.bytes > MAX_PRODUCT_IMAGE_SIZE ||
    typeof asset.format !== "string" ||
    !ALLOWED_IMAGE_FORMATS.has(asset.format.toLowerCase())
  ) {
    throw new AppError("Activity image verification failed.", 400);
  }
};

export const deleteUnusedImageAsset = async (
  purpose: UploadPurpose,
  publicId: string,
) => {
  const expectedPrefix = `${UPLOAD_FOLDERS[purpose]}/`;

  if (!publicId.startsWith(expectedPrefix)) {
    throw new AppError("Invalid image asset reference.", 400);
  }

  let asset;

  try {
    asset = await cloudinary.api.resource(publicId, {
      resource_type: "image",
    });
  } catch (error) {
    const status =
      typeof error === "object" && error !== null && "http_code" in error
        ? error.http_code
        : undefined;

    if (status === 404) {
      return {
        deleted: false,
        alreadyDeleted: true,
      };
    }

    throw new AppError(
      "Unable to verify the image asset with Cloudinary.",
      502,
    );
  }

  if (
    asset.resource_type !== "image" ||
    asset.public_id !== publicId ||
    typeof asset.secure_url !== "string" ||
    !asset.secure_url.startsWith("https://res.cloudinary.com/")
  ) {
    throw new AppError("Invalid Cloudinary image asset.", 400);
  }

  // Never delete an image that is referenced by any product.
  const productReference = await Product.exists({
    $or: [{ "images.publicId": publicId }, { "images.url": asset.secure_url }],
  });

  if (productReference) {
    throw new AppError("This image is still being used by a product.", 409);
  }

  // Category images currently store URLs rather than public IDs.
  const categoryReference = await Category.exists({
    $or: [
      { "images.women": asset.secure_url },
      { "images.men": asset.secure_url },
      { "images.default": asset.secure_url },
    ],
  });

  if (categoryReference) {
    throw new AppError("This image is still being used by a category.", 409);
  }

  // Never delete an image that is referenced by an activity.
  const activityReference = await Activity.exists({
    $or: [{ "image.publicId": publicId }, { "image.url": asset.secure_url }],
  });

  if (activityReference) {
    throw new AppError("This image is still being used by an activity.", 409);
  }

  let result;

  try {
    result = await cloudinary.uploader.destroy(publicId, {
      resource_type: "image",
      invalidate: true,
    });
  } catch {
    throw new AppError("Unable to delete the Cloudinary image.", 502);
  }

  if (result.result !== "ok" && result.result !== "not found") {
    throw new AppError("Cloudinary could not delete the image.", 502);
  }

  return {
    deleted: result.result === "ok",
    alreadyDeleted: result.result === "not found",
  };
};

export interface CloudinaryListedImageAsset {
  publicId: string;
  secureUrl: string;
  createdAt: string;
}

export const listCloudinaryImageAssets = async (
  purpose: UploadPurpose,
  nextCursor?: string,
): Promise<{
  assets: CloudinaryListedImageAsset[];
  nextCursor?: string;
}> => {
  const response = await cloudinary.api.resources({
    resource_type: "image",
    type: "upload",
    prefix: `${UPLOAD_FOLDERS[purpose]}/`,
    max_results: 500,
    ...(nextCursor ? { next_cursor: nextCursor } : {}),
  });

  return {
    assets: response.resources.map(
      (resource: {
        public_id: string;
        secure_url: string;
        created_at: string;
      }) => ({
        publicId: resource.public_id,
        secureUrl: resource.secure_url,
        createdAt: resource.created_at,
      }),
    ),
    ...(response.next_cursor ? { nextCursor: response.next_cursor } : {}),
  };
};
