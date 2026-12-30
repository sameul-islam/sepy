import Product from "../models/Product.js";
import Variant from "../models/Variant.js";
import GeographyArea from "../models/GeographyArea.js";
import ShippingZone from "../models/ShippingZone.js";

import { getStoreSettings } from "./store-settings.service.js";

import type { CreateShippingQuoteInput } from "../schemas/shipping-quote.schema.js";

import AppError from "../utils/AppError.js";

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

const calculateWeightSteps = (
  totalWeightGrams: number,
  baseWeightGrams: number,
  additionalWeightStepGrams: number,
): number => {
  if (totalWeightGrams <= baseWeightGrams) {
    return 0;
  }

  return Math.ceil(
    (totalWeightGrams - baseWeightGrams) / additionalWeightStepGrams,
  );
};

export const createShippingQuote = async (input: CreateShippingQuoteInput) => {
  const areaCode = input.areaCode.trim().toUpperCase();

  const settings = await getStoreSettings();
  const deliverySettings = settings.delivery;

  if (!deliverySettings?.enabled) {
    throw new AppError("Delivery service is currently unavailable.", 503);
  }

  const area = await GeographyArea.findOne({
    code: areaCode,
    level: {
      $in: ["upazila", "city_corporation", "metro_thana"],
    },
    isActive: true,
  })
    .select("code level name.local name.en")
    .lean();

  if (!area) {
    throw new AppError(
      "The selected delivery area was not found or is inactive.",
      404,
    );
  }

  const zone = await ShippingZone.findOne({
    isActive: true,
    coverage: {
      $elemMatch: {
        areaCode,
        areaType: area.level,
      },
    },
  }).lean();

  if (!zone) {
    throw new AppError(
      "Delivery is not currently available in this area.",
      422,
    );
  }

  const variantIds = input.items.map((item) => item.variantId);

  const variants = await Variant.find({
    _id: { $in: variantIds },
    isActive: true,
  })
    .select("_id product price stock weightGrams isActive")
    .lean();

  if (variants.length !== input.items.length) {
    throw new AppError(
      "One or more selected product variants are unavailable.",
      409,
    );
  }

  const productIds = [
    ...new Set(variants.map((variant) => variant.product.toString())),
  ];

  const activeProducts = await Product.find({
    _id: { $in: productIds },
    status: "active",
  })
    .select("_id")
    .lean();

  if (activeProducts.length !== productIds.length) {
    throw new AppError("One or more selected products are unavailable.", 409);
  }

  const variantMap = new Map(
    variants.map((variant) => [variant._id.toString(), variant]),
  );

  let totalWeightGrams = 0;
  let itemSubtotal = 0;

  for (const item of input.items) {
    const variant = variantMap.get(item.variantId);

    if (!variant) {
      throw new AppError("A selected product variant could not be found.", 409);
    }

    if (!Number.isSafeInteger(variant.stock) || variant.stock < item.quantity) {
      throw new AppError(
        "One or more selected variants do not have sufficient stock.",
        409,
      );
    }

    if (
      typeof variant.weightGrams !== "number" ||
      !Number.isSafeInteger(variant.weightGrams) ||
      variant.weightGrams <= 0
    ) {
      throw new AppError(
        "Shipping weight is not configured for one or more selected variants.",
        409,
      );
    }

    totalWeightGrams += variant.weightGrams * item.quantity;

    itemSubtotal += variant.price * item.quantity;

    if (
      !Number.isSafeInteger(totalWeightGrams) ||
      !Number.isFinite(itemSubtotal)
    ) {
      throw new AppError("Unable to calculate the shipping quote safely.", 422);
    }
  }

  itemSubtotal = roundMoney(itemSubtotal);

  const rate = zone.rate;

  const additionalWeightSteps = calculateWeightSteps(
    totalWeightGrams,
    rate.baseWeightGrams,
    rate.additionalWeightStepGrams,
  );

  const calculatedShippingCharge =
    rate.customerBaseCharge +
    additionalWeightSteps * rate.customerAdditionalWeightCharge;

  if (
    !Number.isSafeInteger(calculatedShippingCharge) ||
    calculatedShippingCharge < 0
  ) {
    throw new AppError("Unable to calculate a valid delivery charge.", 422);
  }

  let shippingCharge = calculatedShippingCharge;
  let freeShippingApplied = false;

  if (deliverySettings?.freeShippingEnabled) {
    const minimumOrder = deliverySettings.freeShippingMinimumOrder;

    if (
      typeof minimumOrder !== "number" ||
      !Number.isFinite(minimumOrder) ||
      minimumOrder < 0
    ) {
      throw new AppError("Free delivery settings are incomplete.", 503);
    }

    if (itemSubtotal >= minimumOrder) {
      shippingCharge = 0;
      freeShippingApplied = true;
    }
  }

  return {
    available: true,
    area: {
      code: area.code,
      name: area.name,
      level: area.level,
    },
    zone: {
      name: zone.name,
    },
    itemSubtotal,
    totalWeightGrams,
    shippingCharge,
    freeShippingApplied,
    currency: settings.currency,
  };
};
