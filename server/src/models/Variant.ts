import mongoose, { type InferSchemaType, type Model } from "mongoose";

const variantSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
      index: true,
    },

    sku: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 64,
    },

    size: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: 40,
    },

    color: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 60,
    },

    weightGrams: {
      type: Number,
      min: 1,
      validate: {
        validator: (value: number | undefined) =>
          value === undefined || (Number.isSafeInteger(value) && value > 0),
        message: "Weight must be a positive integer in grams",
      },
    },

    price: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: (value: number) => Number.isFinite(value) && value > 0,
        message: "Price must be a finite positive number",
      },
    },

    costPrice: {
      type: Number,
      min: 0,
      validate: {
        validator: (value: number | undefined) =>
          value === undefined ||
          (Number.isFinite(value) &&
            Number.isSafeInteger(Math.round(value * 100)) &&
            Math.abs(value * 100 - Math.round(value * 100)) < 1e-8 &&
            value >= 0),
        message: "Cost price must be a valid non-negative monetary amount",
      },
    },

    compareAtPrice: {
      type: Number,
      min: 0,
      validate: {
        validator: (value: number | undefined) =>
          value === undefined || (Number.isFinite(value) && value > 0),
        message: "Compare-at price must be a finite positive number",
      },
    },

    stock: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
      validate: {
        validator: (value: number) => Number.isSafeInteger(value) && value >= 0,
        message: "Stock must be a non-negative integer",
      },
    },

    isActive: {
      type: Boolean,
      required: true,
      default: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

variantSchema.index({ sku: 1 }, { unique: true });
variantSchema.index({ product: 1, isActive: 1 });

variantSchema.index({ product: 1, size: 1, color: 1 }, { unique: true });

export type VariantDocument = InferSchemaType<typeof variantSchema>;

const Variant =
  (mongoose.models.Variant as Model<VariantDocument> | undefined) ??
  mongoose.model<VariantDocument>("Variant", variantSchema);

export default Variant;
