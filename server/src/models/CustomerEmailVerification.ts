import mongoose, { type InferSchemaType, type Model } from "mongoose";

const customerEmailVerificationSchema = new mongoose.Schema(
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
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

// Automatically remove expired verification records.
customerEmailVerificationSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0 },
);

export type CustomerEmailVerificationDocument = InferSchemaType<
  typeof customerEmailVerificationSchema
>;

const CustomerEmailVerification =
  (mongoose.models.CustomerEmailVerification as
    | Model<CustomerEmailVerificationDocument>
    | undefined) ??
  mongoose.model<CustomerEmailVerificationDocument>(
    "CustomerEmailVerification",
    customerEmailVerificationSchema,
  );

export default CustomerEmailVerification;
