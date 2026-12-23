import mongoose, { type InferSchemaType, type Model } from "mongoose";

const coverageSchema = new mongoose.Schema(
  {
    areaCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 32,
    },

    areaType: {
      type: String,
      enum: ["upazila", "city_corporation", "metro_thana"],
      required: true,
    },
  },
  { _id: false },
);

const shippingRateSchema = new mongoose.Schema(
  {
    baseWeightGrams: {
      type: Number,
      required: true,
      min: 1,
      validate: Number.isSafeInteger,
    },

    additionalWeightStepGrams: {
      type: Number,
      required: true,
      min: 1,
      validate: Number.isSafeInteger,
    },

    customerBaseCharge: {
      type: Number,
      required: true,
      min: 0,
      validate: Number.isSafeInteger,
    },

    customerAdditionalWeightCharge: {
      type: Number,
      required: true,
      min: 0,
      validate: Number.isSafeInteger,
    },

    courierBaseCost: {
      type: Number,
      required: true,
      min: 0,
      validate: Number.isSafeInteger,
    },

    courierAdditionalWeightCost: {
      type: Number,
      required: true,
      min: 0,
      validate: Number.isSafeInteger,
    },
  },
  { _id: false },
);

const shippingZoneSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 120,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },

    coverage: {
      type: [coverageSchema],
      required: true,
      validate: {
        validator: (items: { areaCode: string }[]) =>
          items.length > 0 &&
          new Set(items.map((item) => item.areaCode)).size === items.length,
        message: "Zone coverage must contain unique areas.",
      },
    },

    rate: {
      type: shippingRateSchema,
      required: true,
    },

    isActive: {
      type: Boolean,
      required: true,
      default: false,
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
  },
);

shippingZoneSchema.index({ slug: 1 }, { unique: true });

// One geographical area can belong to only one shipping zone.
shippingZoneSchema.index({ "coverage.areaCode": 1 }, { unique: true });

shippingZoneSchema.index({ isActive: 1, name: 1 });

export type ShippingZoneDocument = InferSchemaType<typeof shippingZoneSchema>;

const ShippingZone =
  (mongoose.models.ShippingZone as Model<ShippingZoneDocument> | undefined) ??
  mongoose.model<ShippingZoneDocument>("ShippingZone", shippingZoneSchema);

export default ShippingZone;
