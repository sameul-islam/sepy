import "dotenv/config";

import mongoose from "mongoose";

import connectDatabase from "../config/database.js";
import Activity from "../models/Activity.js";

const INITIAL_ACTIVITIES = [
  {
    name: "Training",
    slug: "training",
    sortOrder: 0,
  },
  {
    name: "Running",
    slug: "running",
    sortOrder: 1,
  },
  {
    name: "Yoga & Studio",
    slug: "yoga-studio",
    sortOrder: 2,
  },
  {
    name: "Everyday Movement",
    slug: "everyday-movement",
    sortOrder: 3,
  },
] as const;

async function main(): Promise<void> {
  await connectDatabase();

  try {
    const names = INITIAL_ACTIVITIES.map((item) => item.name);
    const slugs = INITIAL_ACTIVITIES.map((item) => item.slug);

    const existingActivities = await Activity.find({
      $or: [{ name: { $in: names } }, { slug: { $in: slugs } }],
    })
      .select("name slug")
      .lean();

    for (const expected of INITIAL_ACTIVITIES) {
      const nameConflict = existingActivities.find(
        (item) =>
          item.name.toLowerCase() === expected.name.toLowerCase() &&
          item.slug !== expected.slug,
      );

      const slugConflict = existingActivities.find(
        (item) => item.slug === expected.slug && item.name !== expected.name,
      );

      if (nameConflict || slugConflict) {
        throw new Error(
          `Activity name/slug conflict detected for "${expected.name}". No records were created.`,
        );
      }
    }

    let createdCount = 0;
    let existingCount = 0;

    for (const activity of INITIAL_ACTIVITIES) {
      const existing = await Activity.findOne({
        slug: activity.slug,
      }).lean();

      if (existing) {
        existingCount++;
        console.log(`[EXISTS] ${activity.name}`);
        continue;
      }

      await Activity.create({
        ...activity,
        isActive: true,
      });

      createdCount++;
      console.log(`[CREATED] ${activity.name}`);
    }

    const verifiedActivities = await Activity.find({
      slug: { $in: slugs },
    })
      .select("name slug isActive sortOrder")
      .sort({ sortOrder: 1 })
      .lean();

    if (verifiedActivities.length !== INITIAL_ACTIVITIES.length) {
      throw new Error(
        "Activity verification failed. Expected four Activity documents.",
      );
    }

    console.log("\n========== ACTIVITY SEED SUMMARY ==========");
    console.log(`Created: ${createdCount}`);
    console.log(`Already existed: ${existingCount}`);
    console.log(`Verified: ${verifiedActivities.length}`);

    console.table(verifiedActivities);

    console.log("Activity seed completed successfully.");
    console.log("===========================================\n");
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("\nACTIVITY SEED FAILED:");
  console.error(error);
  process.exitCode = 1;
});
