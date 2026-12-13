import mongoose, { type InferSchemaType, type Model } from "mongoose";

export const MAX_HOMEPAGE_ACTIVITIES = 4;

const homepageActivityConfigSchema = new mongoose.Schema(
  {
    _id: {
      type: String,
      default: "homepage-activity-config",
    },

    activities: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Activity",
        },
      ],
      default: [],
      validate: {
        validator: (ids: mongoose.Types.ObjectId[]) =>
          ids.length <= MAX_HOMEPAGE_ACTIVITIES &&
          new Set(ids.map(String)).size === ids.length,
        message: "Homepage can have a maximum of four unique activities",
      },
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

export type HomepageActivityConfigDocument = InferSchemaType<
  typeof homepageActivityConfigSchema
>;

const HomepageActivityConfig =
  (mongoose.models.HomepageActivityConfig as
    | Model<HomepageActivityConfigDocument>
    | undefined) ??
  mongoose.model<HomepageActivityConfigDocument>(
    "HomepageActivityConfig",
    homepageActivityConfigSchema,
  );

export default HomepageActivityConfig;
