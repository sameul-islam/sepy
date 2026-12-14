import "dotenv/config";

import mongoose, { type ClientSession, type Types } from "mongoose";

import connectDatabase from "../config/database.js";
import Activity from "../models/Activity.js";
import Product from "../models/Product.js";

const LEGACY_ACTIVITY_MAP: Record<string, string> = {
  Training: "training",
  Running: "running",
  "Yoga & Studio": "yoga-studio",
  "Everyday Movement": "everyday-movement",
};

const REQUIRED_ACTIVITY_SLUGS = Object.values(LEGACY_ACTIVITY_MAP);

type ProductRecord = {
  _id: Types.ObjectId;
  name: string;
  details?: {
    activity?: string[];
  };
};

type MigrationEntry = {
  id: string;
  name: string;
  current: string[];
  proposed: string[];
};

type MigrationPlan = {
  entries: MigrationEntry[];
  changedCount: number;
  unchangedCount: number;
};

async function buildMigrationPlan(
  session?: ClientSession,
): Promise<MigrationPlan> {
  let productQuery = Product.find({})
    .select("_id name details.activity")
    .sort({ _id: 1 })
    .lean();

  let activityQuery = Activity.find({
    slug: { $in: REQUIRED_ACTIVITY_SLUGS },
  })
    .select("name slug isActive")
    .sort({ slug: 1 })
    .lean();

  if (session) {
    productQuery = productQuery.session(session);
    activityQuery = activityQuery.session(session);
  }

  const products = (await productQuery) as ProductRecord[];

  const activities = (await activityQuery) as {
    name: string;
    slug: string;
    isActive: boolean;
  }[];

  const activityMap = new Map(
    activities.map((activity) => [activity.slug, activity]),
  );

  const missingSlugs = REQUIRED_ACTIVITY_SLUGS.filter(
    (slug) => !activityMap.has(slug),
  );

  if (missingSlugs.length > 0) {
    throw new Error(
      `Required Activities are missing: ${missingSlugs.join(", ")}`,
    );
  }

  const inactiveActivities = activities.filter(
    (activity) => !activity.isActive,
  );

  if (inactiveActivities.length > 0) {
    throw new Error(
      `Required Activities are inactive: ${inactiveActivities
        .map((activity) => activity.slug)
        .join(", ")}`,
    );
  }

  const entries: MigrationEntry[] = [];

  let changedCount = 0;
  let unchangedCount = 0;

  for (const product of products) {
    const current = product.details?.activity ?? [];

    const proposed = current.map((value) => {
      const mapped = LEGACY_ACTIVITY_MAP[value];

      if (mapped) {
        return mapped;
      }

      if (activityMap.has(value)) {
        return value;
      }

      throw new Error(
        `Unmapped Activity "${value}" found in product "${product.name}".`,
      );
    });

    if (new Set(proposed).size !== proposed.length) {
      throw new Error(
        `Duplicate Activity values found in product "${product.name}".`,
      );
    }

    const changed = JSON.stringify(current) !== JSON.stringify(proposed);

    if (changed) {
      changedCount++;
    } else {
      unchangedCount++;
    }

    entries.push({
      id: product._id.toString(),
      name: product.name,
      current,
      proposed,
    });
  }

  return {
    entries,
    changedCount,
    unchangedCount,
  };
}

function printMigrationPlan(plan: MigrationPlan): void {
  console.log("\n========== PRODUCT ACTIVITY MIGRATION ==========\n");

  for (const entry of plan.entries) {
    const changed =
      JSON.stringify(entry.current) !== JSON.stringify(entry.proposed);

    console.log(`${changed ? "[UPDATE]" : "[UNCHANGED]"} ${entry.name}`);
    console.log(`  Current:  ${entry.current.join(", ") || "None"}`);
    console.log(`  Proposed: ${entry.proposed.join(", ") || "None"}`);
    console.log("---------------------------------------------");
  }

  console.log("\nSUMMARY:");
  console.log(`Total products: ${plan.entries.length}`);
  console.log(`Products requiring updates: ${plan.changedCount}`);
  console.log(`Products already matching: ${plan.unchangedCount}`);

  console.log("\nNo database changes have been made yet.");
  console.log("================================================\n");
}

function createSnapshot(plan: MigrationPlan): string {
  return JSON.stringify(
    plan.entries.map((entry) => ({
      id: entry.id,
      current: entry.current,
    })),
  );
}

async function applyMigration(
  session: ClientSession,
  reviewedSnapshot: string,
): Promise<number> {
  const freshPlan = await buildMigrationPlan(session);

  // Prevent migration if data changed after the reviewed preview.
  if (createSnapshot(freshPlan) !== reviewedSnapshot) {
    throw new Error(
      "Database changed after preview. Migration stopped. Run the preview again.",
    );
  }

  let updatedCount = 0;

  for (const entry of freshPlan.entries) {
    if (JSON.stringify(entry.current) === JSON.stringify(entry.proposed)) {
      continue;
    }

    const result = await Product.updateOne(
      {
        _id: new mongoose.Types.ObjectId(entry.id),
      },
      {
        $set: {
          "details.activity": entry.proposed,
        },
      },
      {
        session,
        runValidators: true,
      },
    );

    if (result.matchedCount !== 1 || result.modifiedCount !== 1) {
      throw new Error(
        `Could not safely update "${entry.name}". Transaction will be rolled back.`,
      );
    }

    updatedCount++;
  }

  // Verify every Product again inside the transaction.
  const verifiedPlan = await buildMigrationPlan(session);

  for (const entry of verifiedPlan.entries) {
    if (JSON.stringify(entry.current) !== JSON.stringify(entry.proposed)) {
      throw new Error(
        `Verification failed for "${entry.name}". Transaction will be rolled back.`,
      );
    }
  }

  return updatedCount;
}

async function main(): Promise<void> {
  const shouldApply = process.argv.includes("--apply");

  await connectDatabase();

  try {
    const plan = await buildMigrationPlan();

    printMigrationPlan(plan);

    if (!shouldApply) {
      console.log("DRY RUN SUCCESSFUL.");
      console.log("No database changes were made.");
      return;
    }

    const reviewedSnapshot = createSnapshot(plan);

    const session = await mongoose.startSession();

    let updatedCount = 0;

    try {
      await session.withTransaction(async () => {
        updatedCount = await applyMigration(session, reviewedSnapshot);
      });
    } finally {
      await session.endSession();
    }

    console.log("\n========== MIGRATION COMPLETED ==========");
    console.log(`Products updated: ${updatedCount}`);
    console.log(`Products verified: ${plan.entries.length}`);
    console.log("All Activity values verified successfully.");
    console.log("==========================================\n");
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("\nPRODUCT ACTIVITY MIGRATION FAILED:");
  console.error(error);
  process.exitCode = 1;
});
