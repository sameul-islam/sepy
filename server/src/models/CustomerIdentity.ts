import mongoose, { type InferSchemaType, type Model } from "mongoose";

const customerIdentitySchema = new mongoose.Schema(
  {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
    },

    provider: {
      type: String,
      enum: ["google"],
      required: true,
    },

    providerUserId: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
    },

    emailVerified: {
      type: Boolean,
      required: true,
      default: false,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

// One Google identity cannot belong to multiple customers.
customerIdentitySchema.index(
  { provider: 1, providerUserId: 1 },
  { unique: true },
);

// A customer can have only one identity per provider.
customerIdentitySchema.index({ customerId: 1, provider: 1 }, { unique: true });

export type CustomerIdentityDocument = InferSchemaType<
  typeof customerIdentitySchema
>;

const CustomerIdentity =
  (mongoose.models.CustomerIdentity as
    | Model<CustomerIdentityDocument>
    | undefined) ??
  mongoose.model<CustomerIdentityDocument>(
    "CustomerIdentity",
    customerIdentitySchema,
  );

export default CustomerIdentity;
