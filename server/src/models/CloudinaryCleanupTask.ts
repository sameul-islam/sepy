import mongoose, { type InferSchemaType, type Model } from "mongoose";

const cloudinaryCleanupTaskSchema = new mongoose.Schema(
  {
    purpose: {
      type: String,
      enum: ["product", "category", "activity"],
      required: true,
    },

    publicId: {
      type: String,
      required: true,
      trim: true,
      maxlength: 255,
    },

    status: {
      type: String,
      enum: ["pending", "processing", "completed", "skipped", "failed"],
      default: "pending",
      required: true,
    },

    attempts: {
      type: Number,
      default: 0,
      min: 0,
      required: true,
    },

    nextAttemptAt: {
      type: Date,
      default: Date.now,
      required: true,
    },

    lockedUntil: Date,
    lockToken: String,
    lastError: {
      type: String,
      maxlength: 2000,
    },
    completedAt: Date,
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

cloudinaryCleanupTaskSchema.index(
  { purpose: 1, publicId: 1 },
  { unique: true },
);

cloudinaryCleanupTaskSchema.index({
  status: 1,
  nextAttemptAt: 1,
  createdAt: 1,
});

cloudinaryCleanupTaskSchema.index({
  status: 1,
  lockedUntil: 1,
});

// Automatically remove completed cleanup tasks after 30 days.
cloudinaryCleanupTaskSchema.index(
  { completedAt: 1 },
  {
    expireAfterSeconds: 30 * 24 * 60 * 60,
  },
);

export type CloudinaryCleanupTaskDocument = InferSchemaType<
  typeof cloudinaryCleanupTaskSchema
>;

const CloudinaryCleanupTask =
  (mongoose.models.CloudinaryCleanupTask as
    | Model<CloudinaryCleanupTaskDocument>
    | undefined) ??
  mongoose.model<CloudinaryCleanupTaskDocument>(
    "CloudinaryCleanupTask",
    cloudinaryCleanupTaskSchema,
  );

export default CloudinaryCleanupTask;
