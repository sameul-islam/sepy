import mongoose, { type InferSchemaType, type Model } from "mongoose";

const isValidMoney = (value: number | undefined) =>
  value === undefined ||
  (Number.isFinite(value) &&
    Number.isSafeInteger(Math.round(value * 100)) &&
    Math.abs(value * 100 - Math.round(value * 100)) < 1e-8 &&
    value >= 0);

const orderCustomerSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["guest", "registered"],
      required: true,
    },

    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      default: null,
    },

    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    phone: {
      type: String,
      required: true,
      trim: true,
      maxlength: 24,
    },

    email: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 254,
      default: null,
    },
  },
  { _id: false },
);

const orderAddressSchema = new mongoose.Schema(
  {
    recipientName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    phone: {
      type: String,
      required: true,
      trim: true,
      maxlength: 24,
    },

    divisionId: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },

    divisionName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    districtId: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },

    districtName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    upazilaId: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },

    upazilaName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    streetAddress: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },

    deliveryNote: {
      type: String,
      trim: true,
      maxlength: 500,
      default: null,
    },
  },
  { _id: false },
);

const orderItemSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },

    variantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Variant",
      required: true,
    },

    sku: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 64,
    },

    productName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },

    size: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: 40,
      default: null,
    },

    color: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 60,
      default: null,
    },

    imageUrl: {
      type: String,
      trim: true,
      maxlength: 2048,
      default: null,
    },

    quantity: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isSafeInteger,
        message: "Quantity must be a positive integer",
      },
    },

    unitPrice: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: (value: number) => isValidMoney(value) && value > 0,
        message: "Unit price must be a valid positive amount",
      },
    },

    unitCostPrice: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: (value: number) => isValidMoney(value),
        message: "Unit cost price must be a valid monetary amount",
      },
    },

    lineSubtotal: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: (value: number) => isValidMoney(value),
        message: "Line subtotal must be a valid monetary amount",
      },
    },

    lineCostTotal: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: (value: number) => isValidMoney(value),
        message: "Line cost total must be a valid monetary amount",
      },
    },
  },
  { _id: false },
);

const appliedPromotionSchema = new mongoose.Schema(
  {
    promotionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Promotion",
      default: null,
    },

    code: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: 60,
      default: null,
    },

    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },

    benefitType: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },

    discountAmount: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: (value: number) => isValidMoney(value),
        message: "Promotion discount must be a valid monetary amount",
      },
    },

    details: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
  },
  { _id: false },
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      maxlength: 40,
    },

    idempotencyKey: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      maxlength: 128,
      select: false,
    },

    idempotencyOwner: {
      type: String,
      trim: true,
      maxlength: 128,
      select: false,
    },

    idempotencyRequestHash: {
      type: String,
      match: /^[a-f0-9]{64}$/,
      select: false,
    },

    customer: {
      type: orderCustomerSchema,
      required: true,
    },

    items: {
      type: [orderItemSchema],
      required: true,
      validate: {
        validator: (items: unknown[]) =>
          items.length >= 1 && items.length <= 50,
        message: "An order must contain between 1 and 50 items",
      },
    },

    shippingAddress: {
      type: orderAddressSchema,
      required: true,
    },

    verification: {
      status: {
        type: String,
        enum: ["pending", "verified", "failed"],
        required: true,
        default: "pending",
      },

      method: {
        type: String,
        enum: ["phone_call", "otp", "admin_review"],
        default: null,
      },

      verifiedAt: {
        type: Date,
        default: null,
      },

      verifiedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null,
      },
    },

    currency: {
      type: String,
      required: true,
      enum: ["BDT"],
      default: "BDT",
    },

    totals: {
      subtotal: {
        type: Number,
        required: true,
        min: 0,
        validate: isValidMoney,
      },

      itemDiscountTotal: {
        type: Number,
        required: true,
        min: 0,
        default: 0,
        validate: isValidMoney,
      },

      deliveryCharge: {
        type: Number,
        required: true,
        min: 0,
        validate: isValidMoney,
      },

      courierCost: {
        type: Number,
        required: true,
        min: 0,
        default: 0,
        validate: isValidMoney,
      },

      shippingDiscount: {
        type: Number,
        required: true,
        min: 0,
        default: 0,
        validate: isValidMoney,
      },

      discountTotal: {
        type: Number,
        required: true,
        min: 0,
        default: 0,
        validate: isValidMoney,
      },

      grandTotal: {
        type: Number,
        required: true,
        min: 0,
        validate: isValidMoney,
      },

      totalCost: {
        type: Number,
        required: true,
        min: 0,
        validate: isValidMoney,
      },
    },

    appliedPromotions: {
      type: [appliedPromotionSchema],
      default: [],
      validate: {
        validator: (items: unknown[]) => items.length <= 20,
        message: "An order cannot contain more than 20 promotions",
      },
    },

    payment: {
      method: {
        type: String,
        enum: ["cod", "online"],
        required: true,
        default: "cod",
      },

      status: {
        type: String,
        enum: ["pending", "paid", "failed", "partially_refunded", "refunded"],
        required: true,
        default: "pending",
      },

      paidAt: {
        type: Date,
        default: null,
      },

      transactionReference: {
        type: String,
        trim: true,
        maxlength: 160,
        default: null,
      },
    },

    status: {
      type: String,
      enum: [
        "placed",
        "confirmed",
        "processing",
        "shipped",
        "delivered",
        "cancelled",
        "returned",
      ],
      required: true,
      default: "placed",
    },

    fulfillmentStatus: {
      type: String,
      enum: [
        "unfulfilled",
        "processing",
        "packed",
        "shipped",
        "delivered",
        "returned",
      ],
      required: true,
      default: "unfulfilled",
    },

    stockReservedUntil: {
      type: Date,
      required: true,
    },

    stockReleasedAt: {
      type: Date,
      default: null,
    },

    confirmedAt: {
      type: Date,
      default: null,
    },

    shippedAt: {
      type: Date,
      default: null,
    },

    deliveredAt: {
      type: Date,
      default: null,
    },

    cancelledAt: {
      type: Date,
      default: null,
    },

    internalNote: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: null,
      select: false,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

orderSchema.index({ "customer.customerId": 1, createdAt: -1 });
orderSchema.index({ "customer.phone": 1, createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ "payment.status": 1, createdAt: -1 });
orderSchema.index({ fulfillmentStatus: 1, createdAt: -1 });
orderSchema.index({
  status: 1,
  "verification.status": 1,
  stockReleasedAt: 1,
  stockReservedUntil: 1,
});

export type OrderDocument = InferSchemaType<typeof orderSchema>;

const Order =
  (mongoose.models.Order as Model<OrderDocument> | undefined) ??
  mongoose.model<OrderDocument>("Order", orderSchema);

export default Order;
