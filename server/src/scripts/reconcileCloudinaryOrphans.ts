import mongoose from "mongoose";

import connectDatabase from "../config/database.js";

import Product from "../models/Product.js";
import Category from "../models/Category.js";

import {
  listCloudinaryImageAssets,
  type UploadPurpose,
} from "../services/cloudinary.service.js";

import { enqueueCloudinaryCleanupBatch } from "../services/cloudinary-cleanup-queue.service.js";

const GRACE_PERIOD_MS = 24 * 60 * 60 * 1000;

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const PURPOSES: UploadPurpose[] = ["product", "category"];

async function reconcilePurpose(purpose: UploadPurpose): Promise<void> {
  let nextCursor: string | undefined;

  let scanned = 0;
  let queued = 0;
  let skipped = 0;

  const cutoff = Date.now() - GRACE_PERIOD_MS;

  console.info(`Starting Cloudinary orphan scan: ${purpose}`);

  do {
    const result = await listCloudinaryImageAssets(purpose, nextCursor);

    const eligibleAssets = result.assets.filter((asset) => {
      const parts = asset.publicId.split("/");
      const expectedFolder = purpose === "product" ? "products" : "categories";

      const createdAt = Date.parse(asset.createdAt);

      return (
        parts.length === 3 &&
        parts[0] === "sepy" &&
        parts[1] === expectedFolder &&
        UUID_PATTERN.test(parts[2]) &&
        Number.isFinite(createdAt) &&
        createdAt <= cutoff &&
        typeof asset.secureUrl === "string" &&
        asset.secureUrl.startsWith("https://res.cloudinary.com/")
      );
    });

    scanned += result.assets.length;

    if (eligibleAssets.length > 0) {
      const publicIds = eligibleAssets.map((asset) => asset.publicId);

      const imageUrls = eligibleAssets.map((asset) => asset.secureUrl);

      const [products, categories] = await Promise.all([
        Product.find({
          $or: [
            { "images.publicId": { $in: publicIds } },
            { "images.url": { $in: imageUrls } },
          ],
        })
          .select("images.publicId images.url")
          .lean(),

        Category.find({
          $or: [
            { "images.women": { $in: imageUrls } },
            { "images.men": { $in: imageUrls } },
            { "images.default": { $in: imageUrls } },
          ],
        })
          .select("images.women images.men images.default")
          .lean(),
      ]);

      const referencedPublicIds = new Set<string>();
      const referencedUrls = new Set<string>();

      for (const product of products) {
        for (const image of product.images ?? []) {
          if (image.publicId) {
            referencedPublicIds.add(image.publicId);
          }

          if (image.url) {
            referencedUrls.add(image.url);
          }
        }
      }

      for (const category of categories) {
        const images = category.images;

        if (!images) continue;

        if (images.women) referencedUrls.add(images.women);
        if (images.men) referencedUrls.add(images.men);
        if (images.default) referencedUrls.add(images.default);
      }

      const orphanAssets = eligibleAssets.filter(
        (asset) =>
          !referencedPublicIds.has(asset.publicId) &&
          !referencedUrls.has(asset.secureUrl),
      );

      skipped += eligibleAssets.length - orphanAssets.length;

      await enqueueCloudinaryCleanupBatch(
        orphanAssets.map((asset) => ({
          purpose,
          publicId: asset.publicId,
        })),
      );

      queued += orphanAssets.length;
    }

    nextCursor = result.nextCursor;
  } while (nextCursor);

  console.info(
    `Cloudinary ${purpose} scan completed. Scanned: ${scanned}, queued: ${queued}, referenced/skipped: ${skipped}`,
  );
}

async function main(): Promise<void> {
  await connectDatabase();

  try {
    for (const purpose of PURPOSES) {
      await reconcilePurpose(purpose);
    }

    console.info("Cloudinary orphan reconciliation completed.");
  } finally {
    await mongoose.disconnect();
  }
}

void main().catch((error: unknown) => {
  console.error("Cloudinary orphan reconciliation failed:", error);
  process.exitCode = 1;
});
