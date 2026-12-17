import mongoose, { type InferSchemaType, type Model } from "mongoose";

const customerPasswordResetSchema = new mongoose.Schema(
  {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
      unique: true,
    },

    tokenHash: {
      type: String,
      required: true,
      unique: true,
      select: false,
    },

    expiresAt: {
      type: Date,
      required: true,
    },

    consumedAt: {
      type: Date,
      default: null,
    },

    lastSentAt: {
      type: Date,
      required: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

// Automatically remove expired password reset records.
customerPasswordResetSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type CustomerPasswordResetDocument = InferSchemaType<
  typeof customerPasswordResetSchema
>;

const CustomerPasswordReset =
  (mongoose.models.CustomerPasswordReset as
    | Model<CustomerPasswordResetDocument>
    | undefined) ??
  mongoose.model<CustomerPasswordResetDocument>(
    "CustomerPasswordReset",
    customerPasswordResetSchema,
  );

export default CustomerPasswordReset;
