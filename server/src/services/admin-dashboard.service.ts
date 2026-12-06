import Product from "../models/Product.js";
import Variant from "../models/Variant.js";
import Category from "../models/Category.js";

const LOW_STOCK_THRESHOLD = 5;

export const getAdminDashboardSummary = async () => {
  // 1. Product summary and recently updated products.
  const [productAggregation, categoryAggregation, inventoryAggregation] =
    await Promise.all([
      Product.aggregate([
        {
          $facet: {
            summary: [
              {
                $group: {
                  _id: null,
                  total: { $sum: 1 },
                  active: {
                    $sum: {
                      $cond: [{ $eq: ["$status", "active"] }, 1, 0],
                    },
                  },
                  draft: {
                    $sum: {
                      $cond: [{ $eq: ["$status", "draft"] }, 1, 0],
                    },
                  },
                  archived: {
                    $sum: {
                      $cond: [{ $eq: ["$status", "archived"] }, 1, 0],
                    },
                  },
                },
              },
              {
                $project: {
                  _id: 0,
                  total: 1,
                  active: 1,
                  draft: 1,
                  archived: 1,
                },
              },
            ],

            recentProducts: [
              {
                $sort: {
                  updatedAt: -1,
                  _id: -1,
                },
              },
              {
                $limit: 5,
              },
              {
                $lookup: {
                  from: "categories",
                  localField: "category",
                  foreignField: "_id",
                  as: "categoryDetails",
                },
              },
              {
                $unwind: {
                  path: "$categoryDetails",
                  preserveNullAndEmptyArrays: true,
                },
              },
              {
                $project: {
                  _id: 0,
                  id: { $toString: "$_id" },
                  name: 1,
                  slug: 1,
                  status: 1,
                  updatedAt: 1,

                  image: {
                    $cond: [
                      {
                        $gt: [
                          {
                            $size: {
                              $ifNull: ["$images", []],
                            },
                          },
                          0,
                        ],
                      },
                      {
                        $let: {
                          vars: {
                            firstImage: {
                              $arrayElemAt: ["$images", 0],
                            },
                          },
                          in: {
                            url: "$$firstImage.url",
                            alt: "$$firstImage.alt",
                          },
                        },
                      },
                      null,
                    ],
                  },

                  category: {
                    $ifNull: ["$categoryDetails.name", null],
                  },
                },
              },
            ],
          },
        },
      ]),

      // 2. Category summary.
      Category.aggregate([
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            active: {
              $sum: {
                $cond: [{ $eq: ["$isActive", true] }, 1, 0],
              },
            },
            inactive: {
              $sum: {
                $cond: [{ $eq: ["$isActive", false] }, 1, 0],
              },
            },
          },
        },
        {
          $project: {
            _id: 0,
            total: 1,
            active: 1,
            inactive: 1,
          },
        },
      ]),

      // 3. Inventory summary.
      // Only active variants belonging to active products
      // and active categories are included.
      Variant.aggregate([
        {
          $match: {
            isActive: true,
          },
        },
        {
          $lookup: {
            from: "products",
            let: {
              productId: "$product",
            },
            pipeline: [
              {
                $match: {
                  $expr: {
                    $and: [
                      { $eq: ["$_id", "$$productId"] },
                      { $eq: ["$status", "active"] },
                    ],
                  },
                },
              },
              {
                $lookup: {
                  from: "categories",
                  localField: "category",
                  foreignField: "_id",
                  as: "categoryDetails",
                },
              },
              {
                $unwind: "$categoryDetails",
              },
              {
                $match: {
                  "categoryDetails.isActive": true,
                },
              },
              {
                $project: {
                  _id: 1,
                },
              },
            ],
            as: "eligibleProduct",
          },
        },
        {
          $unwind: "$eligibleProduct",
        },
        {
          $group: {
            _id: null,

            inStockVariants: {
              $sum: {
                $cond: [{ $gt: ["$stock", LOW_STOCK_THRESHOLD] }, 1, 0],
              },
            },

            lowStockVariants: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $gte: ["$stock", 1] },
                      { $lte: ["$stock", LOW_STOCK_THRESHOLD] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },

            outOfStockVariants: {
              $sum: {
                $cond: [{ $eq: ["$stock", 0] }, 1, 0],
              },
            },

            lowStockProductIds: {
              $addToSet: {
                $cond: [
                  {
                    $and: [
                      { $gte: ["$stock", 1] },
                      { $lte: ["$stock", LOW_STOCK_THRESHOLD] },
                    ],
                  },
                  "$eligibleProduct._id",
                  null,
                ],
              },
            },

            outOfStockProductIds: {
              $addToSet: {
                $cond: [{ $eq: ["$stock", 0] }, "$eligibleProduct._id", null],
              },
            },
          },
        },
        {
          $project: {
            _id: 0,
            inStockVariants: 1,
            lowStockVariants: 1,
            outOfStockVariants: 1,

            lowStockProducts: {
              $size: {
                $filter: {
                  input: "$lowStockProductIds",
                  as: "productId",
                  cond: { $ne: ["$$productId", null] },
                },
              },
            },

            outOfStockProducts: {
              $size: {
                $filter: {
                  input: "$outOfStockProductIds",
                  as: "productId",
                  cond: { $ne: ["$$productId", null] },
                },
              },
            },
          },
        },
      ]),
    ]);

  // 4. Safely handle empty collections.
  const productSummary = productAggregation[0]?.summary?.[0] ?? {
    total: 0,
    active: 0,
    draft: 0,
    archived: 0,
  };

  const categorySummary = categoryAggregation[0] ?? {
    total: 0,
    active: 0,
    inactive: 0,
  };

  const inventorySummary = inventoryAggregation[0] ?? {
    inStockVariants: 0,
    lowStockVariants: 0,
    outOfStockVariants: 0,
    lowStockProducts: 0,
    outOfStockProducts: 0,
  };

  const recentProducts = productAggregation[0]?.recentProducts ?? [];

  // 5. Return the dashboard summary.
  return {
    products: productSummary,

    categories: categorySummary,

    inventory: {
      ...inventorySummary,
      lowStockThreshold: LOW_STOCK_THRESHOLD,
    },

    recentProducts,

    generatedAt: new Date().toISOString(),
  };
};
