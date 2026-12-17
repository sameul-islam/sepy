import mongoose, { type InferSchemaType, type Model } from "mongoose";

const customerEmailChangeSchema = new mongoose.Schema(
  {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
      unique: true,
    },

    pendingEmail: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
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

customerEmailChangeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type CustomerEmailChangeDocument = InferSchemaType<
  typeof customerEmailChangeSchema
>;

const CustomerEmailChange =
  (mongoose.models.CustomerEmailChange as
    | Model<CustomerEmailChangeDocument>
    | undefined) ??
  mongoose.model<CustomerEmailChangeDocument>(
    "CustomerEmailChange",
    customerEmailChangeSchema,
  );

export default CustomerEmailChange;
