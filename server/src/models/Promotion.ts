import mongoose, { type InferSchemaType, type Model } from "mongoose";

const promotionConditionSchema = new mongoose.Schema(
  {
    minimumOrderAmount: {
      type: Number,
      min: 0,
      default: null,
    },

    maximumOrderAmount: {
      type: Number,
      min: 0,
      default: null,
    },

    firstSuccessfulOrderOnly: {
      type: Boolean,
      default: false,
    },

    registeredCustomerOnly: {
      type: Boolean,
      default: false,
    },

    productIds: {
      type: [mongoose.Schema.Types.ObjectId],
      ref: "Product",
      default: [],
    },

    categoryIds: {
      type: [mongoose.Schema.Types.ObjectId],
      ref: "Category",
      default: [],
    },
  },
  { _id: false },
);

const promotionBenefitSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: [
        "percentage_discount",
        "fixed_discount",
        "free_shipping",
        "buy_x_get_y",
        "free_gift",
      ],
      required: true,
    },

    value: {
      type: Number,
      min: 0,
      default: null,
    },

    maximumDiscount: {
      type: Number,
      min: 0,
      default: null,
    },

    buyQuantity: {
      type: Number,
      min: 1,
      default: null,
    },

    getQuantity: {
      type: Number,
      min: 1,
      default: null,
    },

    giftProductId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      default: null,
    },
  },
  { _id: false },
);

const promotionSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },

    code: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: 60,
      default: null,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },

    status: {
      type: String,
      enum: ["draft", "scheduled", "active", "paused", "expired", "archived"],
      default: "draft",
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

    priority: {
      type: Number,
      min: 0,
      default: 0,
      validate: Number.isSafeInteger,
    },

    audience: {
      type: [String],
      enum: ["guest", "registered"],
      default: ["registered"],
      required: true,
    },

    conditions: {
      type: promotionConditionSchema,
      default: () => ({}),
    },

    benefits: {
      type: [promotionBenefitSchema],
      required: true,
      validate: {
        validator: (items: unknown[]) =>
          items.length >= 1 && items.length <= 10,
        message: "A promotion must contain 1 to 10 benefits.",
      },
    },

    usageLimit: {
      total: {
        type: Number,
        min: 1,
        default: null,
      },

      perCustomer: {
        type: Number,
        min: 1,
        default: null,
      },
    },

    stacking: {
      allowed: {
        type: Boolean,
        default: false,
      },

      group: {
        type: String,
        trim: true,
        maxlength: 80,
        default: null,
      },
    },

    usageCount: {
      type: Number,
      min: 0,
      default: 0,
      validate: Number.isSafeInteger,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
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

promotionSchema.index(
  { code: 1 },
  {
    unique: true,
    partialFilterExpression: {
      code: { $type: "string" },
    },
  },
);

promotionSchema.index({ status: 1, startsAt: 1, endsAt: 1 });

promotionSchema.index({ status: 1, priority: -1 });

export type PromotionDocument = InferSchemaType<typeof promotionSchema>;

const Promotion =
  (mongoose.models.Promotion as Model<PromotionDocument> | undefined) ??
  mongoose.model<PromotionDocument>("Promotion", promotionSchema);

export default Promotion;
