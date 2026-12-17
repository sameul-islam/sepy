import mongoose, { type InferSchemaType, type Model } from "mongoose";

const googleOAuthTransactionSchema = new mongoose.Schema(
  {
    stateHash: {
      type: String,
      required: true,
      unique: true,
      select: false,
    },

    nonceHash: {
      type: String,
      required: true,
      select: false,
    },

    codeVerifierEncrypted: {
      type: String,
      required: true,
      select: false,
    },

    browserBindingHash: {
      type: String,
      required: true,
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

googleOAuthTransactionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type GoogleOAuthTransactionDocument = InferSchemaType<
  typeof googleOAuthTransactionSchema
>;

const GoogleOAuthTransaction =
  (mongoose.models.GoogleOAuthTransaction as
    | Model<GoogleOAuthTransactionDocument>
    | undefined) ??
  mongoose.model<GoogleOAuthTransactionDocument>(
    "GoogleOAuthTransaction",
    googleOAuthTransactionSchema,
  );

export default GoogleOAuthTransaction;
