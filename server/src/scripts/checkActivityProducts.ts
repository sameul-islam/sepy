import "dotenv/config";

import mongoose from "mongoose";

import connectDatabase from "../config/database.js";
import Activity from "../models/Activity.js";
import Product from "../models/Product.js";

type ProductActivityRecord = {
  _id: mongoose.Types.ObjectId;
  name: string;
  details?: {
    activity?: string[];
  };
};

async function main(): Promise<void> {
  await connectDatabase();

  try {
    const [products, activities] = await Promise.all([
      Product.find({})
        .select("_id name details.activity")
        .sort({ name: 1 })
        .lean() as Promise<ProductActivityRecord[]>,

      Activity.find({})
        .select("name slug isActive sortOrder")
        .sort({ sortOrder: 1, name: 1 })
        .lean(),
    ]);

    const activityUsage = new Map<string, number>();

    let productsWithActivities = 0;
    let productsWithoutActivities = 0;

    console.log("\n========== ACTIVITY DATABASE INSPECTION ==========\n");

    console.log("ACTIVITY DOCUMENTS:");
    console.table(
      activities.map((activity) => ({
        name: activity.name,
        slug: activity.slug,
        isActive: activity.isActive,
        sortOrder: activity.sortOrder,
      })),
    );

    console.log("\nPRODUCT ACTIVITY DETAILS:\n");

    for (const product of products) {
      const assignedActivities = product.details?.activity ?? [];

      if (assignedActivities.length > 0) {
        productsWithActivities += 1;
      } else {
        productsWithoutActivities += 1;
      }

      for (const activity of assignedActivities) {
        activityUsage.set(activity, (activityUsage.get(activity) ?? 0) + 1);
      }

      console.log(`Product: ${product.name}`);
      console.log(`Activities: ${assignedActivities.join(", ") || "None"}`);
      console.log("------------------------------------------");
    }

    console.log("\nDISTINCT ACTIVITY VALUES:\n");

    console.table(
      [...activityUsage.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([activity, productCount]) => ({
          activity,
          productCount,
        })),
    );

    console.log("\nSUMMARY:");
    console.log(`Total products: ${products.length}`);
    console.log(`Products with activities: ${productsWithActivities}`);
    console.log(`Products without activities: ${productsWithoutActivities}`);
    console.log(`Total Activity documents: ${activities.length}`);
    console.log(`Distinct assigned Activity values: ${activityUsage.size}`);

    console.log("\nInspection completed. No database changes were made.");
    console.log("===================================================\n");
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("\nACTIVITY INSPECTION FAILED:");
  console.error(error);
  process.exitCode = 1;
});
