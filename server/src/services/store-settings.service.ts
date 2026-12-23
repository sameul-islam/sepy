import StoreSettings from "../models/StoreSettings.js";
import type { UpdateStoreSettingsInput } from "../schemas/store-settings.schema.js";

const DEFAULT_SETTINGS = {
  key: "main" as const,
  currency: "BDT" as const,

  dispatch: {
    countryCode: "BD",
    countryName: "Bangladesh",
  },

  delivery: {
    policy: "zone" as const,
    enabled: false,
    freeShippingEnabled: false,
    freeShippingMinimumOrder: null,
  },

  welcomeOffer: {
    enabled: false,
    audience: "registered" as const,
    firstSuccessfulOrderOnly: true,
    discountType: "percentage" as const,
    discountValue: 0,
    maximumDiscount: null,
    minimumOrderAmount: 0,
    startsAt: null,
    endsAt: null,
  },
};

export const getStoreSettings = async () => {
  const settings = await StoreSettings.findOneAndUpdate(
    { key: "main" },
    {
      $setOnInsert: DEFAULT_SETTINGS,
    },
    {
      new: true,
      upsert: true,
      setDefaultsOnInsert: true,
    },
  )
    .select("-__v")
    .lean();

  if (!settings) {
    throw new Error("Unable to initialize store settings.");
  }

  return settings;
};

export const updateStoreSettings = async (
  input: UpdateStoreSettingsInput,
  adminId: string,
) => {
  await getStoreSettings();
  const settings = await StoreSettings.findOneAndUpdate(
    { key: "main" },
    {
      $set: {
        delivery: {
          policy: "zone",
          enabled: input.delivery.enabled,
          freeShippingEnabled: input.delivery.freeShippingEnabled,
          freeShippingMinimumOrder: input.delivery.freeShippingMinimumOrder,
        },

        welcomeOffer: {
          enabled: input.welcomeOffer.enabled,
          audience: "registered",
          firstSuccessfulOrderOnly: true,
          discountType: input.welcomeOffer.discountType,
          discountValue: input.welcomeOffer.discountValue,
          maximumDiscount: input.welcomeOffer.maximumDiscount,
          minimumOrderAmount: input.welcomeOffer.minimumOrderAmount,
          startsAt: input.welcomeOffer.startsAt
            ? new Date(input.welcomeOffer.startsAt)
            : null,
          endsAt: input.welcomeOffer.endsAt
            ? new Date(input.welcomeOffer.endsAt)
            : null,
        },

        updatedBy: adminId,
      },
    },
    {
      new: true,
      upsert: true,
      runValidators: true,
      setDefaultsOnInsert: true,
    },
  )
    .select("-__v")
    .lean();

  if (!settings) {
    throw new Error("Unable to update store settings.");
  }

  return settings;
};
