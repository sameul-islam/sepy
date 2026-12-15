import mongoose, { type InferSchemaType, type Model } from "mongoose";

const customerSessionSchema = new mongoose.Schema(
  {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
      index: true,
    },

    refreshTokenHash: {
      type: String,
      required: true,
      unique: true,
      select: false,
    },

    previousRefreshTokenHash: {
      type: String,
      default: null,
      select: false,
    },

    encryptedSuccessorRefreshToken: {
      type: String,
      default: null,
      select: false,
    },

    refreshTokenRotatedAt: {
      type: Date,
      default: null,
    },

    refreshRetryUntil: {
      type: Date,
      default: null,
    },

    expiresAt: {
      type: Date,
      required: true,
    },

    revokedAt: {
      type: Date,
      default: null,
    },

    lastUsedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

customerSessionSchema.index({ previousRefreshTokenHash: 1 });
customerSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type CustomerSessionDocument = InferSchemaType<
  typeof customerSessionSchema
>;

const CustomerSession =
  (mongoose.models.CustomerSession as
    | Model<CustomerSessionDocument>
    | undefined) ??
  mongoose.model<CustomerSessionDocument>(
    "CustomerSession",
    customerSessionSchema,
  );

export default CustomerSession;
