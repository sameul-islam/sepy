import mongoose, { type InferSchemaType, type Model } from "mongoose";

const databaseMaintenanceLogSchema = new mongoose.Schema(
  {
    adminId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    action: {
      type: String,
      enum: ["orphan.cleanup"],
      required: true,
    },

    operationId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      unique: true,
    },

    totalDeleted: {
      type: Number,
      required: true,
      min: 0,
    },

    collections: [
      {
        collectionName: {
          type: String,
          required: true,
        },

        deletedCount: {
          type: Number,
          required: true,
          min: 0,
        },
      },
    ],

    completedAt: {
      type: Date,
      required: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

databaseMaintenanceLogSchema.index({
  createdAt: -1,
  _id: -1,
});

databaseMaintenanceLogSchema.index({
  adminId: 1,
  createdAt: -1,
});

export type DatabaseMaintenanceLogDocument = InferSchemaType<
  typeof databaseMaintenanceLogSchema
>;

const DatabaseMaintenanceLog =
  (mongoose.models.DatabaseMaintenanceLog as
    | Model<DatabaseMaintenanceLogDocument>
    | undefined) ??
  mongoose.model<DatabaseMaintenanceLogDocument>(
    "DatabaseMaintenanceLog",
    databaseMaintenanceLogSchema,
  );

export default DatabaseMaintenanceLog;
