import mongoose, { type InferSchemaType, type Model } from "mongoose";

const activityImageSchema = new mongoose.Schema(
  {
    url: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2048,
    },

    alt: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },

    publicId: {
      type: String,
      required: true,
      trim: true,
      maxlength: 255,
    },

    width: {
      type: Number,
      required: true,
      min: 1,
    },

    height: {
      type: Number,
      required: true,
      min: 1,
    },
  },
  {
    _id: false,
  },
);

const activitySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 120,
      immutable: true,
    },

    // Activity images are optional.
    // Homepage selection separately requires an image.
    image: {
      type: activityImageSchema,
      required: false,
      default: undefined,
    },

    isActive: {
      type: Boolean,
      required: true,
      default: true,
    },

    sortOrder: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
      validate: {
        validator: (value: number) => Number.isSafeInteger(value),
        message: "Sort order must be a non-negative integer",
      },
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

activitySchema.index({ slug: 1 }, { unique: true });

activitySchema.index({
  isActive: 1,
  sortOrder: 1,
});

export type ActivityDocument = InferSchemaType<typeof activitySchema>;

const Activity =
  (mongoose.models.Activity as Model<ActivityDocument> | undefined) ??
  mongoose.model<ActivityDocument>("Activity", activitySchema);

export default Activity;
