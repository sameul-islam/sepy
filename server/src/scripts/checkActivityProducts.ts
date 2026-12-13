import "dotenv/config";

import mongoose from "mongoose";
import connectDatabase from "../config/database.js";
import Product from "../models/Product.js";

async function main() {
  await connectDatabase();

  try {
    const products = await Product.find({})
      .select("name details.activity")
      .sort({ name: 1 })
      .lean();

    console.table(
      products.map((product) => ({
        name: product.name,
        activities: product.details?.activity?.join(", ") || "None",
      })),
    );

    console.log(`\nTotal products: ${products.length}`);
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
