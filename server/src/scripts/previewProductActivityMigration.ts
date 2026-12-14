import "dotenv/config";

import mongoose from "mongoose";

import connectDatabase from "../config/database.js";
import Activity from "../models/Activity.js";
import Product from "../models/Product.js";

const LEGACY_ACTIVITY_MAP: Record<string, string> = {
  Training: "training",
  Running: "running",
  "Yoga & Studio": "yoga-studio",
  "Everyday Movement": "everyday-movement",
};

type ProductRecord = {
  _id: mongoose.Types.ObjectId;
  name: string;
  details?: {
    activity?: string[];
  };
};

async function main(): Promise<void> {
  await connectDatabase();

  try {
    const products = (await Product.find({})
      .select("_id name details.activity")
      .sort({ name: 1 })
      .lean()) as ProductRecord[];

    const expectedSlugs = Object.values(LEGACY_ACTIVITY_MAP);

    const activities = await Activity.find({
      slug: { $in: expectedSlugs },
    })
      .select("name slug isActive")
      .lean();

    const activityMap = new Map(
      activities.map((activity) => [activity.slug, activity]),
    );

    const missingSlugs = expectedSlugs.filter((slug) => !activityMap.has(slug));

    if (missingSlugs.length > 0) {
      throw new Error(
        `Required Activity documents are missing: ${missingSlugs.join(", ")}`,
      );
    }

    const missingLabels = new Set<string>();
    let changedCount = 0;
    let unchangedCount = 0;
    let productsWithActivities = 0;
    let productsWithoutActivities = 0;

    console.log("\n========== PRODUCT ACTIVITY MIGRATION PREVIEW ==========\n");

    console.log("PRODUCT DETAILS:\n");

    for (const product of products) {
      const current = product.details?.activity ?? [];

      const proposed = current.map((value) => {
        const mapped = LEGACY_ACTIVITY_MAP[value];

        if (mapped) {
          return mapped;
        }

        // Already-migrated slugs are also accepted.
        if (activityMap.has(value)) {
          return value;
        }

        missingLabels.add(value);
        return value;
      });

      const hasDuplicates = new Set(proposed).size !== proposed.length;

      const changed = JSON.stringify(current) !== JSON.stringify(proposed);

      if (current.length > 0) {
        productsWithActivities++;
      } else {
        productsWithoutActivities++;
      }

      if (changed) {
        changedCount++;
      } else {
        unchangedCount++;
      }

      console.log(`${changed ? "[UPDATE]" : "[UNCHANGED]"} ${product.name}`);
      console.log(`  Current:  ${current.join(", ") || "None"}`);
      console.log(`  Proposed: ${proposed.join(", ") || "None"}`);

      if (hasDuplicates) {
        console.log("  WARNING: Duplicate Activity values detected.");
      }

      console.log("---------------------------------------------");
    }

    console.log("\nACTIVITY DOCUMENTS:\n");

    console.table(
      activities.map((activity) => ({
        name: activity.name,
        slug: activity.slug,
        isActive: activity.isActive,
      })),
    );

    console.log("\nSUMMARY:");
    console.log(`Total products: ${products.length}`);
    console.log(`Products with activities: ${productsWithActivities}`);
    console.log(`Products without activities: ${productsWithoutActivities}`);
    console.log(`Products requiring updates: ${changedCount}`);
    console.log(`Products already matching: ${unchangedCount}`);

    console.log("\nUNMAPPED ACTIVITY VALUES:");

    if (missingLabels.size === 0) {
      console.log("None");
    } else {
      console.table([...missingLabels].map((value) => ({ value })));
    }

    console.log("\nRESULT:");

    if (missingLabels.size > 0) {
      console.log("FAILED: Unmapped Activity values were found.");
    } else {
      console.log("READY: All Activity values have valid mappings.");
    }

    console.log("\nNo database changes were made.");
    console.log("========================================================\n");
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("\nPRODUCT ACTIVITY PREVIEW FAILED:");
  console.error(error);
  process.exitCode = 1;
});
