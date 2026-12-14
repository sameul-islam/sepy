import mongoose, { type InferSchemaType, type Model } from "mongoose";

const productImageSchema = new mongoose.Schema(
  {
    url: {
      type: String,
      required: true,
      trim: true,
    },

    alt: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },

    color: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 60,
    },

    publicId: {
      type: String,
      trim: true,
      maxlength: 255,
    },

    width: {
      type: Number,
      min: 1,
      validate: {
        validator: (value: number | undefined) =>
          value === undefined || Number.isSafeInteger(value),
        message: "Image width must be a positive integer",
      },
    },

    height: {
      type: Number,
      min: 1,
      validate: {
        validator: (value: number | undefined) =>
          value === undefined || Number.isSafeInteger(value),
        message: "Image height must be a positive integer",
      },
    },
  },
  {
    _id: false,
  },
);

const productDetailsSchema = new mongoose.Schema(
  {
    material: {
      type: String,
      trim: true,
      maxlength: 160,
    },

    fit: {
      type: String,
      trim: true,
      maxlength: 120,
    },

    careInstructions: {
      type: [String],
      default: [],
      validate: {
        validator: (items: string[]) =>
          items.length <= 12 &&
          items.every((item) => item.trim().length > 0 && item.length <= 240),
        message: "Care instructions must contain up to 12 valid items",
      },
    },

    activity: {
      type: [
        {
          type: String,
          trim: true,
          lowercase: true,
          maxlength: 120,
        },
      ],
      default: [],
      validate: {
        validator: (items: string[]) =>
          items.length <= 10 &&
          new Set(items).size === items.length &&
          items.every((item) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item)),
        message: "Activity must contain up to 10 unique valid slugs",
      },
    },
  },
  {
    _id: false,
  },
);

const productOptionsSchema = new mongoose.Schema(
  {
    colors: {
      type: [String],
      default: [],
      lowercase: true,
      trim: true,
      validate: {
        validator: (items: string[]) =>
          items.length <= 60 &&
          new Set(items).size === items.length &&
          items.every((item) => item.length > 0 && item.length <= 60),
        message: "Product colors must contain up to 60 unique valid items",
      },
    },

    sizes: {
      type: [String],
      default: [],
      uppercase: true,
      trim: true,
      validate: {
        validator: (items: string[]) =>
          items.length <= 40 &&
          new Set(items).size === items.length &&
          items.every((item) => item.length > 0 && item.length <= 40),
        message: "Product sizes must contain up to 40 unique valid items",
      },
    },
  },
  {
    _id: false,
  },
);

const productSearchSchema = new mongoose.Schema(
  {
    categoryName: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 100,
    },

    colors: {
      type: [String],
      default: [],
      validate: {
        validator: (items: string[]) =>
          items.length <= 100 &&
          items.every((item) => item.trim().length > 0 && item.length <= 60),
        message: "Search colors must contain up to 100 valid items",
      },
    },
  },
  {
    _id: false,
  },
);

const productSeoSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      trim: true,
      maxlength: 70,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 170,
    },
  },
  {
    _id: false,
  },
);

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },

    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 180,
    },

    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 10000,
    },

    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      required: true,
    },

    audience: {
      type: String,
      enum: ["women", "men", "unisex"],
      required: true,
    },

    images: {
      type: [productImageSchema],
      required: true,
      validate: {
        validator: (images: unknown[]) =>
          images.length >= 1 && images.length <= 250,
        message: "A product must have between 1 and 250 images",
      },
    },

    options: {
      type: productOptionsSchema,
      default: undefined,
    },

    isFeatured: {
      type: Boolean,
      required: true,
      default: false,
    },

    featuredOrder: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
      validate: {
        validator: (value: number) => Number.isSafeInteger(value),
        message: "Featured order must be a non-negative integer",
      },
    },

    highlights: {
      type: [String],
      default: [],
      validate: {
        validator: (items: string[]) =>
          items.length <= 8 &&
          items.every((item) => item.trim().length > 0 && item.length <= 180),
        message: "Highlights must contain up to 8 valid items",
      },
    },

    details: {
      type: productDetailsSchema,
      default: () => ({}),
    },

    search: {
      type: productSearchSchema,
      default: () => ({
        colors: [],
      }),
    },

    seo: {
      type: productSeoSchema,
      default: () => ({}),
    },

    status: {
      type: String,
      enum: ["draft", "active", "archived"],
      default: "draft",
      required: true,
    },

    variantMutationVersion: {
      type: Number,
      required: true,
      default: 0,
      select: false,
      min: 0,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

productSchema.index({ slug: 1 }, { unique: true });
productSchema.index({ category: 1, status: 1 });
productSchema.index({ status: 1, createdAt: -1 });
productSchema.index({
  status: 1,
  isFeatured: 1,
  featuredOrder: 1,
  createdAt: -1,
});

export type ProductDocument = InferSchemaType<typeof productSchema>;

const Product =
  (mongoose.models.Product as Model<ProductDocument> | undefined) ??
  mongoose.model<ProductDocument>("Product", productSchema);

export default Product;
