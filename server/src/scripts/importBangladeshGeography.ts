import "dotenv/config";

import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";

import connectDatabase from "../config/database.js";
import GeographyArea from "../models/GeographyArea.js";

type SourceArea = {
  id: string;
  name: {
    local: string;
    en: string;
    slug: string;
  };
  district?: SourceArea[];
  upazila?: SourceArea[];
};

type SourceFile = {
  _attribution?: string;
  data: SourceArea[];
};

type GeographyRecord = {
  code: string;
  level: "division" | "district" | "upazila";
  parentCode: string | null;
  name: {
    local: string;
    en: string;
  };
  slug: string;
  isActive: true;
  sortOrder: number;
  source: "open_admin_data";
};

function validateAndFlatten(data: SourceArea[]): GeographyRecord[] {
  const records: GeographyRecord[] = [];
  const codes = new Set<string>();

  function add(
    area: SourceArea,
    level: GeographyRecord["level"],
    parentCode: string | null,
    sortOrder: number,
  ): void {
    if (
      !area.id?.trim() ||
      !area.name?.local?.trim() ||
      !area.name?.en?.trim() ||
      !area.name?.slug?.trim()
    ) {
      throw new Error("Invalid geography record detected.");
    }

    const code = area.id.trim().toUpperCase();

    if (codes.has(code)) {
      throw new Error(`Duplicate geography code: ${code}`);
    }

    codes.add(code);

    records.push({
      code,
      level,
      parentCode,
      name: {
        local: area.name.local.trim(),
        en: area.name.en.trim(),
      },
      slug: area.name.slug.trim().toLowerCase(),
      isActive: true,
      sortOrder,
      source: "open_admin_data",
    });
  }

  data.forEach((division, divisionIndex) => {
    add(division, "division", null, divisionIndex);

    if (!Array.isArray(division.district)) {
      throw new Error(`Missing districts for ${division.id}`);
    }

    division.district.forEach((district, districtIndex) => {
      add(district, "district", division.id, districtIndex);

      if (!Array.isArray(district.upazila)) {
        throw new Error(`Missing upazilas for ${district.id}`);
      }

      district.upazila.forEach((upazila, upazilaIndex) => {
        add(upazila, "upazila", district.id, upazilaIndex);
      });
    });
  });

  return records;
}

async function main(): Promise<void> {
  try {
    const dataPath = fileURLToPath(
      new URL("../data/bangladesh/hierarchy.json", import.meta.url),
    );

    const raw = await readFile(dataPath, "utf8");
    const source = JSON.parse(raw) as SourceFile;

    if (!Array.isArray(source.data) || source.data.length !== 8) {
      throw new Error("Expected exactly 8 divisions in the source dataset.");
    }

    const records = validateAndFlatten(source.data);

    const counts = {
      divisions: records.filter((item) => item.level === "division").length,
      districts: records.filter((item) => item.level === "district").length,
      upazilas: records.filter((item) => item.level === "upazila").length,
    };

    if (
      counts.divisions !== 8 ||
      counts.districts !== 64 ||
      counts.upazilas !== 495
    ) {
      throw new Error(`Unexpected source counts: ${JSON.stringify(counts)}`);
    }

    await connectDatabase();

    const existingCodes = await GeographyArea.distinct("code", {
      code: { $in: records.map((item) => item.code) },
    });

    const existingCodeSet = new Set(existingCodes);

    const operations = records
      .filter((item) => !existingCodeSet.has(item.code))
      .map((item) => ({
        insertOne: {
          document: item,
        },
      }));

    const result =
      operations.length > 0
        ? await GeographyArea.bulkWrite(operations, {
            ordered: true,
          })
        : null;

    const verified = await GeographyArea.countDocuments({
      code: { $in: records.map((item) => item.code) },
    });

    if (verified !== records.length) {
      throw new Error(
        `Verification failed. Expected ${records.length}, found ${verified}.`,
      );
    }

    console.log("\n========== BANGLADESH GEOGRAPHY IMPORT ==========");
    console.log("Source:", source._attribution ?? "Attribution unavailable");
    console.log("Divisions:", counts.divisions);
    console.log("Districts:", counts.districts);
    console.log("Upazilas:", counts.upazilas);
    console.log("Total source records:", records.length);
    console.log("Existing records preserved:", existingCodes.length);
    console.log("New records inserted:", result?.insertedCount ?? 0);
    console.log("Verified source records:", verified);
    console.log("Import completed successfully.");
    console.log("=================================================\n");
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("Bangladesh Geography Import Failed:", error);
  process.exitCode = 1;
});
