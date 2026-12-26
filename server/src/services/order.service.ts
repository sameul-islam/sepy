import mongoose from "mongoose";
import { createHash, randomBytes } from "node:crypto";

import Order from "../models/Order.js";
import type { OrderDocument } from "../models/Order.js";
import Product from "../models/Product.js";
import Variant from "../models/Variant.js";
import Customer from "../models/Customer.js";
import GeographyArea from "../models/GeographyArea.js";
import ShippingZone from "../models/ShippingZone.js";

import { getStoreSettings } from "./store-settings.service.js";

import type { CreateOrderInput } from "../schemas/order.schema.js";

import AppError from "../utils/AppError.js";

const STOCK_RESERVATION_MINUTES = 30;

const roundMoney = (amount: number): number => {
  const rounded = Math.round((amount + Number.EPSILON) * 100) / 100;

  if (
    !Number.isFinite(rounded) ||
    !Number.isSafeInteger(Math.round(rounded * 100))
  ) {
    throw new AppError("Unable to calculate a valid order amount.", 422);
  }

  return rounded;
};

const toCents = (amount: number): number => {
  const rounded = roundMoney(amount);
  return Math.round(rounded * 100);
};

const fromCents = (amount: number): number => {
  if (!Number.isSafeInteger(amount) || amount < 0) {
    throw new AppError("Unable to calculate a valid order amount.", 422);
  }

  return amount / 100;
};

const calculateWeightSteps = (
  totalWeightGrams: number,
  baseWeightGrams: number,
  additionalWeightStepGrams: number,
): number => {
  if (
    !Number.isSafeInteger(totalWeightGrams) ||
    !Number.isSafeInteger(baseWeightGrams) ||
    !Number.isSafeInteger(additionalWeightStepGrams) ||
    totalWeightGrams <= 0 ||
    baseWeightGrams <= 0 ||
    additionalWeightStepGrams <= 0
  ) {
    throw new AppError("Invalid shipping weight configuration.", 503);
  }

  if (totalWeightGrams <= baseWeightGrams) {
    return 0;
  }

  return Math.ceil(
    (totalWeightGrams - baseWeightGrams) / additionalWeightStepGrams,
  );
};

export interface OrderCustomerAuth {
  customerId: string;
  sessionId: string;
  name: string;
  email: string;
}

const generateOrderNumber = (): string => {
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = randomBytes(5).toString("hex").toUpperCase();

  return `SEPY-${timestamp}-${random}`;
};

const createIdempotencyContext = (
  input: CreateOrderInput,
  customerAuth: OrderCustomerAuth | null,
) => {
  const normalizedName = input.customer.name
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();

  const normalizedPhone = input.customer.phone.replace(/\D/g, "");

  // Registered customer: bind the key to the customer account.
  // Guest: bind it to a hash of the guest's name and phone.
  const idempotencyOwner = customerAuth
    ? `customer:${customerAuth.customerId}`
    : `guest:${createHash("sha256")
        .update(
          JSON.stringify({
            name: normalizedName,
            phone: normalizedPhone,
          }),
        )
        .digest("hex")}`;

  const normalizedItems = input.items
    .map((item) => ({
      variantId: item.variantId.toLowerCase(),
      quantity: item.quantity,
    }))
    .sort((a, b) => a.variantId.localeCompare(b.variantId));

  const requestPayload = {
    customer: {
      name: normalizedName,
      phone: normalizedPhone,
    },
    shippingAddress: {
      divisionId: input.shippingAddress.divisionId.trim().toUpperCase(),
      districtId: input.shippingAddress.districtId.trim().toUpperCase(),
      upazilaId: input.shippingAddress.upazilaId.trim().toUpperCase(),
      streetAddress: input.shippingAddress.streetAddress
        .trim()
        .replace(/\s+/g, " ")
        .toLowerCase(),
      deliveryNote:
        input.shippingAddress.deliveryNote
          ?.trim()
          .replace(/\s+/g, " ")
          .toLowerCase() ?? null,
    },
    items: normalizedItems,
    paymentMethod: input.paymentMethod,
    promotionCode: input.promotionCode?.trim().toUpperCase() ?? null,
  };

  const idempotencyRequestHash = createHash("sha256")
    .update(JSON.stringify(requestPayload))
    .digest("hex");

  return {
    idempotencyOwner,
    idempotencyRequestHash,
  };
};

const assertIdempotentReplayMatches = (
  order: {
    idempotencyOwner?: string | null;
    idempotencyRequestHash?: string | null;
  },
  idempotencyOwner: string,
  idempotencyRequestHash: string,
) => {
  if (
    !order.idempotencyOwner ||
    !order.idempotencyRequestHash ||
    order.idempotencyOwner !== idempotencyOwner ||
    order.idempotencyRequestHash !== idempotencyRequestHash
  ) {
    throw new AppError(
      "This idempotency key has already been used for a different checkout request.",
      409,
    );
  }
};

export const createOrder = async (
  input: CreateOrderInput,
  customerAuth: OrderCustomerAuth | null,
) => {
  if (input.promotionCode) {
    throw new AppError(
      "Promotion codes are not available yet. Please continue without a promotion code.",
      422,
    );
  }

  const { idempotencyOwner, idempotencyRequestHash } = createIdempotencyContext(
    input,
    customerAuth,
  );

  // Return an existing order when the same request is retried.
  const existingOrder = await Order.findOne({
    idempotencyKey: input.idempotencyKey,
  }).select("+idempotencyKey +idempotencyOwner +idempotencyRequestHash");

  if (existingOrder) {
    assertIdempotentReplayMatches(
      existingOrder,
      idempotencyOwner,
      idempotencyRequestHash,
    );

    return { order: existingOrder, alreadyExisted: true };
  }

  const session = await mongoose.startSession();

  let createdOrder: mongoose.HydratedDocument<OrderDocument> | null = null;
  let alreadyExisted = false;

  try {
    await session.withTransaction(async () => {
      alreadyExisted = false;
      const existingInsideTransaction = await Order.findOne({
        idempotencyKey: input.idempotencyKey,
      })
        .select("+idempotencyKey +idempotencyOwner +idempotencyRequestHash")
        .session(session);

      if (existingInsideTransaction) {
        assertIdempotentReplayMatches(
          existingInsideTransaction,
          idempotencyOwner,
          idempotencyRequestHash,
        );

        createdOrder = existingInsideTransaction;
        alreadyExisted = true;
        return {
          order: createdOrder,
          alreadyExisted,
        };
      }

      let customerSnapshot: {
        type: "guest" | "registered";
        customerId: mongoose.Types.ObjectId | null;
        name: string;
        phone: string;
        email?: string | null;
      };

      if (customerAuth) {
        const customer = await Customer.findOne({
          _id: customerAuth.customerId,
          status: "active",
        })
          .select("_id name email")
          .session(session)
          .lean();

        if (!customer) {
          throw new AppError(
            "Your customer account is unavailable. Please sign in again.",
            401,
          );
        }

        customerSnapshot = {
          type: "registered",
          customerId: customer._id,
          name: customer.name,
          phone: input.customer.phone,
          email: customer.email,
        };
      } else {
        customerSnapshot = {
          type: "guest",
          customerId: null,
          name: input.customer.name,
          phone: input.customer.phone,
          email: null,
        };
      }

      // Validate the complete Bangladesh administrative hierarchy.
      const division = await GeographyArea.findOne({
        code: input.shippingAddress.divisionId.trim().toUpperCase(),
        level: "division",
        isActive: true,
      })
        .session(session)
        .lean();

      if (!division) {
        throw new AppError("The selected division is invalid.", 422);
      }

      const district = await GeographyArea.findOne({
        code: input.shippingAddress.districtId.trim().toUpperCase(),
        level: "district",
        parentCode: division.code,
        isActive: true,
      })
        .session(session)
        .lean();

      if (!district) {
        throw new AppError(
          "The selected district does not belong to the selected division.",
          422,
        );
      }

      const upazila = await GeographyArea.findOne({
        code: input.shippingAddress.upazilaId.trim().toUpperCase(),
        level: "upazila",
        parentCode: district.code,
        isActive: true,
      })
        .session(session)
        .lean();

      if (!upazila) {
        throw new AppError(
          "The selected upazila does not belong to the selected district.",
          422,
        );
      }

      if (!division.name?.en || !district.name?.en || !upazila.name?.en) {
        throw new AppError(
          "The selected delivery area's English name is not configured.",
          503,
        );
      }

      // Load the current store delivery configuration.
      const settings = await getStoreSettings();

      if (!settings.delivery?.enabled) {
        throw new AppError("Delivery service is currently unavailable.", 503);
      }

      // Load all requested variants.
      const variantIds = input.items.map((item) => item.variantId);

      const variants = await Variant.find({
        _id: { $in: variantIds },
        isActive: true,
      })
        .select(
          "_id product sku size color price costPrice stock weightGrams isActive",
        )
        .session(session)
        .lean();

      if (variants.length !== input.items.length) {
        throw new AppError(
          "One or more selected product variants are unavailable.",
          409,
        );
      }

      const variantMap = new Map(
        variants.map((variant) => [variant._id.toString(), variant]),
      );

      const productIds = [
        ...new Set(variants.map((variant) => variant.product.toString())),
      ];

      const products = await Product.find({
        _id: { $in: productIds },
        status: "active",
      })
        .select("_id name images")
        .session(session)
        .lean();

      if (products.length !== productIds.length) {
        throw new AppError(
          "One or more selected products are unavailable.",
          409,
        );
      }

      const productMap = new Map(
        products.map((product) => [product._id.toString(), product]),
      );

      let subtotalCents = 0;
      let totalCostCents = 0;
      let totalWeightGrams = 0;

      const orderItems = input.items.map((requestedItem) => {
        const variant = variantMap.get(requestedItem.variantId);

        if (!variant) {
          throw new AppError(
            "A selected product variant could not be found.",
            409,
          );
        }

        const product = productMap.get(variant.product.toString());

        if (!product) {
          throw new AppError("A selected product is unavailable.", 409);
        }

        if (
          typeof variant.costPrice !== "number" ||
          !Number.isFinite(variant.costPrice) ||
          variant.costPrice < 0
        ) {
          throw new AppError(
            `Cost price is not configured for SKU ${variant.sku}.`,
            409,
          );
        }

        if (
          typeof variant.weightGrams !== "number" ||
          !Number.isSafeInteger(variant.weightGrams) ||
          variant.weightGrams <= 0
        ) {
          throw new AppError(
            `Shipping weight is not configured for SKU ${variant.sku}.`,
            409,
          );
        }

        const unitPriceCents = toCents(variant.price);
        const unitCostCents = toCents(variant.costPrice);

        const lineSubtotalCents = unitPriceCents * requestedItem.quantity;

        const lineCostTotalCents = unitCostCents * requestedItem.quantity;

        if (
          !Number.isSafeInteger(lineSubtotalCents) ||
          !Number.isSafeInteger(lineCostTotalCents)
        ) {
          throw new AppError(
            "Unable to calculate the order totals safely.",
            422,
          );
        }

        subtotalCents += lineSubtotalCents;
        totalCostCents += lineCostTotalCents;
        totalWeightGrams += variant.weightGrams * requestedItem.quantity;

        if (
          !Number.isSafeInteger(subtotalCents) ||
          !Number.isSafeInteger(totalCostCents) ||
          !Number.isSafeInteger(totalWeightGrams)
        ) {
          throw new AppError(
            "Unable to calculate the order totals safely.",
            422,
          );
        }

        return {
          productId: product._id,
          variantId: variant._id,
          sku: variant.sku,
          productName: product.name,
          size: variant.size ?? null,
          color: variant.color ?? null,
          imageUrl: product.images?.[0]?.url ?? null,
          quantity: requestedItem.quantity,
          unitPrice: fromCents(unitPriceCents),
          unitCostPrice: fromCents(unitCostCents),
          lineSubtotal: fromCents(lineSubtotalCents),
          lineCostTotal: fromCents(lineCostTotalCents),
        };
      });

      const subtotal = fromCents(subtotalCents);
      const totalCost = fromCents(totalCostCents);

      // Find the active shipping zone for the selected upazila.
      const zone = await ShippingZone.findOne({
        isActive: true,
        coverage: {
          $elemMatch: {
            areaCode: upazila.code,
            areaType: "upazila",
          },
        },
      })
        .session(session)
        .lean();

      if (!zone) {
        throw new AppError(
          "Delivery is not currently available in this area.",
          422,
        );
      }

      const rate = zone.rate;

      const additionalWeightSteps = calculateWeightSteps(
        totalWeightGrams,
        rate.baseWeightGrams,
        rate.additionalWeightStepGrams,
      );

      const customerDeliveryChargeCents =
        toCents(rate.customerBaseCharge) +
        additionalWeightSteps * toCents(rate.customerAdditionalWeightCharge);

      const courierCostCents =
        toCents(rate.courierBaseCost) +
        additionalWeightSteps * toCents(rate.courierAdditionalWeightCost);

      if (
        !Number.isSafeInteger(customerDeliveryChargeCents) ||
        !Number.isSafeInteger(courierCostCents)
      ) {
        throw new AppError("Unable to calculate delivery charges safely.", 422);
      }

      let shippingDiscountCents = 0;

      if (settings.delivery.freeShippingEnabled) {
        const minimumOrder = settings.delivery.freeShippingMinimumOrder;

        if (
          typeof minimumOrder !== "number" ||
          !Number.isFinite(minimumOrder) ||
          minimumOrder < 0
        ) {
          throw new AppError("Free delivery settings are incomplete.", 503);
        }

        if (subtotal >= minimumOrder) {
          shippingDiscountCents = customerDeliveryChargeCents;
        }
      }

      const grandTotalCents =
        subtotalCents + customerDeliveryChargeCents - shippingDiscountCents;

      if (!Number.isSafeInteger(grandTotalCents) || grandTotalCents < 0) {
        throw new AppError("Unable to calculate the final order amount.", 422);
      }

      // Reserve stock atomically inside the transaction.
      for (const item of input.items) {
        const stockUpdate = await Variant.updateOne(
          {
            _id: item.variantId,
            isActive: true,
            stock: { $gte: item.quantity },
          },
          {
            $inc: {
              stock: -item.quantity,
            },
          },
          {
            session,
          },
        );

        if (stockUpdate.modifiedCount !== 1) {
          throw new AppError(
            "One or more selected variants no longer have sufficient stock.",
            409,
          );
        }
      }

      const now = new Date();

      const stockReservedUntil = new Date(
        now.getTime() + STOCK_RESERVATION_MINUTES * 60 * 1000,
      );

      const orderPayload = {
        orderNumber: generateOrderNumber(),
        idempotencyKey: input.idempotencyKey,

        idempotencyOwner,
        idempotencyRequestHash,

        customer: customerSnapshot,

        items: orderItems,

        shippingAddress: {
          recipientName: input.customer.name,
          phone: input.customer.phone,

          divisionId: division.code,
          divisionName: division.name.en,

          districtId: district.code,
          districtName: district.name.en,

          upazilaId: upazila.code,
          upazilaName: upazila.name.en,

          streetAddress: input.shippingAddress.streetAddress,
          deliveryNote: input.shippingAddress.deliveryNote ?? null,
        },

        currency: settings.currency,

        totals: {
          subtotal,
          itemDiscountTotal: 0,
          deliveryCharge: fromCents(customerDeliveryChargeCents),
          courierCost: fromCents(courierCostCents),
          shippingDiscount: fromCents(shippingDiscountCents),
          discountTotal: fromCents(shippingDiscountCents),
          grandTotal: fromCents(grandTotalCents),
          totalCost,
        },

        appliedPromotions: [],

        payment: {
          method: "cod" as const,
          status: "pending" as const,
        },

        status: "placed" as const,
        fulfillmentStatus: "unfulfilled" as const,

        verification: {
          status: "pending",
          method: null,
          verifiedAt: null,
          verifiedBy: null,
        },

        stockReservedUntil,
        stockReleasedAt: null,
      };

      const order = new Order(orderPayload);
      await order.save({ session });

      createdOrder = order;
    });

    if (!createdOrder) {
      throw new AppError("Unable to create the order. Please try again.", 500);
    }

    return {
      order: createdOrder,
      alreadyExisted: false,
    };
  } catch (error) {
    // Handle concurrent retries with the same idempotency key.
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === 11000
    ) {
      const duplicateOrder = await Order.findOne({
        idempotencyKey: input.idempotencyKey,
      }).select("+idempotencyKey +idempotencyOwner +idempotencyRequestHash");

      if (duplicateOrder) {
        assertIdempotentReplayMatches(
          duplicateOrder,
          idempotencyOwner,
          idempotencyRequestHash,
        );

        return { order: duplicateOrder, alreadyExisted: true };
      }
    }

    throw error;
  } finally {
    await session.endSession();
  }
};
