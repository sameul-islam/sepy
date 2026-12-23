import mongoose, { type InferSchemaType, type Model } from "mongoose";

const storeSettingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      enum: ["main"],
      default: "main",
      required: true,
      unique: true,
    },

    currency: {
      type: String,
      enum: ["BDT"],
      default: "BDT",
      required: true,
    },

    dispatch: {
      countryCode: {
        type: String,
        default: "BD",
        required: true,
        uppercase: true,
      },
      countryName: {
        type: String,
        default: "Bangladesh",
        required: true,
      },
    },

    delivery: {
      policy: {
        type: String,
        enum: ["zone"],
        default: "zone",
        required: true,
      },
      enabled: {
        type: Boolean,
        default: false,
        required: true,
      },
      freeShippingEnabled: {
        type: Boolean,
        default: false,
        required: true,
      },
      freeShippingMinimumOrder: {
        type: Number,
        min: 0,
        default: null,
      },
    },

    welcomeOffer: {
      enabled: {
        type: Boolean,
        default: false,
        required: true,
      },
      audience: {
        type: String,
        enum: ["registered"],
        default: "registered",
        required: true,
      },
      firstSuccessfulOrderOnly: {
        type: Boolean,
        default: true,
        required: true,
      },
      discountType: {
        type: String,
        enum: ["percentage", "fixed"],
        default: "percentage",
        required: true,
      },
      discountValue: {
        type: Number,
        min: 0,
        default: 0,
        required: true,
      },
      maximumDiscount: {
        type: Number,
        min: 0,
        default: null,
      },
      minimumOrderAmount: {
        type: Number,
        min: 0,
        default: 0,
        required: true,
      },
      startsAt: {
        type: Date,
        default: null,
      },
      endsAt: {
        type: Date,
        default: null,
      },
    },

    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
    minimize: false,
  },
);

export type StoreSettingsDocument = InferSchemaType<typeof storeSettingsSchema>;

const StoreSettings =
  (mongoose.models.StoreSettings as Model<StoreSettingsDocument> | undefined) ??
  mongoose.model<StoreSettingsDocument>("StoreSettings", storeSettingsSchema);

export default StoreSettings;
