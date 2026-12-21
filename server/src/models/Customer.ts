import mongoose, { type InferSchemaType, type Model } from "mongoose";

const customerSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
    },

    pendingEmail: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 254,
      default: null,
    },

    pendingEmailExpiresAt: {
      type: Date,
      default: null,
    },

    passwordHash: {
      type: String,
      required: false,
      select: false,
    },

    status: {
      type: String,
      enum: ["pending_verification", "active", "suspended"],
      default: "pending_verification",
      required: true,
    },

    emailVerifiedAt: {
      type: Date,
      default: null,
    },

    googleIdentityReplacementAllowed: {
      type: Boolean,
      default: false,
      required: true,
    },

    verificationEmailLastSentAt: {
      type: Date,
      default: null,
    },

    lastLoginAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

customerSchema.index({ email: 1 }, { unique: true });
customerSchema.index({ status: 1, createdAt: -1 });
customerSchema.index(
  { pendingEmail: 1 },
  {
    unique: true,
    partialFilterExpression: {
      pendingEmail: { $type: "string" },
    },
  },
);

export type CustomerDocument = InferSchemaType<typeof customerSchema>;

const Customer =
  (mongoose.models.Customer as Model<CustomerDocument> | undefined) ??
  mongoose.model<CustomerDocument>("Customer", customerSchema);

export default Customer;
