import mongoose from "mongoose";

import connectDatabase from "../config/database.js";

import Product from "../models/Product.js";
import Category from "../models/Category.js";
import Activity from "../models/Activity.js";

import {
  listCloudinaryImageAssets,
  type UploadPurpose,
} from "../services/cloudinary.service.js";

import { enqueueCloudinaryCleanupBatch } from "../services/cloudinary-cleanup-queue.service.js";

const GRACE_PERIOD_MS = 24 * 60 * 60 * 1000;

const APPLY_CHANGES = process.argv.includes("--apply");

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const PURPOSES: UploadPurpose[] = ["product", "category", "activity"];

async function reconcilePurpose(
  purpose: UploadPurpose,
  applyChanges: boolean,
): Promise<void> {
  let nextCursor: string | undefined;

  let scanned = 0;
  let queued = 0;
  let wouldQueue = 0;
  let skipped = 0;

  const excluded = {
    invalidPath: 0,
    invalidUuid: 0,
    invalidDate: 0,
    withinGracePeriod: 0,
    invalidUrl: 0,
  };

  let referencedByDatabase = 0;

  const cutoff = Date.now() - GRACE_PERIOD_MS;

  console.info(`Starting Cloudinary orphan scan: ${purpose}`);

  do {
    const result = await listCloudinaryImageAssets(purpose, nextCursor);

    const eligibleAssets = [];

    for (const asset of result.assets) {
      const parts = asset.publicId.split("/");
      const expectedFolder =
        purpose === "product"
          ? "products"
          : purpose === "category"
            ? "categories"
            : "activities";

      const createdAt = Date.parse(asset.createdAt);

      let reason: string | null = null;

      if (
        parts.length !== 3 ||
        parts[0] !== "sepy" ||
        parts[1] !== expectedFolder
      ) {
        excluded.invalidPath++;
        reason = "INVALID_FOLDER_OR_PATH";
      } else if (!UUID_PATTERN.test(parts[2])) {
        excluded.invalidUuid++;
        reason = "INVALID_UUID";
      } else if (!Number.isFinite(createdAt)) {
        excluded.invalidDate++;
        reason = "INVALID_CREATED_AT";
      } else if (createdAt > cutoff) {
        excluded.withinGracePeriod++;
        reason = "WITHIN_24_HOUR_GRACE_PERIOD";
      } else if (
        typeof asset.secureUrl !== "string" ||
        !asset.secureUrl.startsWith("https://res.cloudinary.com/")
      ) {
        excluded.invalidUrl++;
        reason = "INVALID_CLOUDINARY_URL";
      }

      if (reason) {
        console.info(`[EXCLUDED] ${asset.publicId} | Reason: ${reason}`);
        continue;
      }

      eligibleAssets.push(asset);
    }

    scanned += result.assets.length;

    if (eligibleAssets.length > 0) {
      const publicIds = eligibleAssets.map((asset) => asset.publicId);

      const imageUrls = eligibleAssets.map((asset) => asset.secureUrl);

      const [products, categories, activities] = await Promise.all([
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

        Activity.find({
          $or: [
            { "image.publicId": { $in: publicIds } },
            { "image.url": { $in: imageUrls } },
          ],
        })
          .select("image.publicId image.url")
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

      for (const activity of activities) {
        if (!activity.image) continue;

        if (activity.image.publicId) {
          referencedPublicIds.add(activity.image.publicId);
        }

        if (activity.image.url) {
          referencedUrls.add(activity.image.url);
        }
      }

      const orphanAssets = eligibleAssets.filter(
        (asset) =>
          !referencedPublicIds.has(asset.publicId) &&
          !referencedUrls.has(asset.secureUrl),
      );

      const orphanPublicIds = new Set(
        orphanAssets.map((asset) => asset.publicId),
      );

      const referencedAssets = eligibleAssets.filter(
        (asset) => !orphanPublicIds.has(asset.publicId),
      );

      referencedByDatabase += referencedAssets.length;

      for (const asset of referencedAssets) {
        console.info(
          `[REFERENCED] ${asset.publicId} | Image is still referenced by the database.`,
        );
      }

      for (const asset of orphanAssets) {
        console.info(`[ORPHAN CANDIDATE] ${asset.publicId}`);
      }

      skipped += eligibleAssets.length - orphanAssets.length;

      if (applyChanges) {
        await enqueueCloudinaryCleanupBatch(
          orphanAssets.map((asset) => ({
            purpose,
            publicId: asset.publicId,
          })),
        );

        queued += orphanAssets.length;
      } else {
        wouldQueue += orphanAssets.length;

        for (const asset of orphanAssets.slice(0, 50)) {
          console.info(`[DRY RUN] Orphan candidate: ${asset.publicId}`);
        }

        if (orphanAssets.length > 50) {
          console.info(
            `[DRY RUN] ${orphanAssets.length - 50} additional candidates omitted from preview.`,
          );
        }
      }
    }

    nextCursor = result.nextCursor;
  } while (nextCursor);

  console.info("\n========== CLOUDINARY RECONCILIATION REPORT ==========");
  console.info(`Purpose: ${purpose}`);
  console.info(`Total scanned: ${scanned}`);
  console.info(`Orphan candidates: ${wouldQueue}`);
  console.info(`Referenced by database: ${referencedByDatabase}`);

  console.info("\nExcluded assets:");
  console.info(`Invalid folder/path: ${excluded.invalidPath}`);
  console.info(`Invalid UUID: ${excluded.invalidUuid}`);
  console.info(`Invalid createdAt: ${excluded.invalidDate}`);
  console.info(`Within 24-hour grace period: ${excluded.withinGracePeriod}`);
  console.info(`Invalid Cloudinary URL: ${excluded.invalidUrl}`);

  console.info(`\nActually queued: ${queued}`);
  console.info("======================================================\n");
}

async function main(): Promise<void> {
  await connectDatabase();

  try {
    console.info(
      APPLY_CHANGES
        ? "Cloudinary orphan reconciliation: APPLY MODE"
        : "Cloudinary orphan reconciliation: DRY RUN MODE",
    );

    for (const purpose of PURPOSES) {
      await reconcilePurpose(purpose, APPLY_CHANGES);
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
