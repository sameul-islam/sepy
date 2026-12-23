import { z } from "zod";

const parentCodeSchema = z
  .string()
  .trim()
  .min(1, "Parent code is required.")
  .max(32)
  .regex(/^[A-Za-z0-9_-]+$/, "Invalid parent code.");

export const getDistrictsSchema = z
  .object({
    body: z.object({}).strict(),
    params: z.object({}).strict(),
    query: z
      .object({
        parentCode: parentCodeSchema,
      })
      .strict(),
  })
  .strict();

export const getAreasSchema = z
  .object({
    body: z.object({}).strict(),
    params: z.object({}).strict(),
    query: z
      .object({
        parentCode: parentCodeSchema,
      })
      .strict(),
  })
  .strict();

export type GeographyParentQuery = {
  parentCode: string;
};
