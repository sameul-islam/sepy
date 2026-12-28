import mongoose from "mongoose";

import Customer from "../models/Customer.js";
import CustomerSession from "../models/CustomerSession.js";
import CustomerIdentity from "../models/CustomerIdentity.js";
import AdminAuditLog from "../models/AdminAuditLog.js";

import type {
  AdminCustomerListQuery,
  AdminUpdateCustomerStatusInput,
} from "../schemas/customer-admin.schema.js";

import AppError from "../utils/AppError.js";

// 1. Get paginated customer list.
export const getAdminCustomers = async (query: AdminCustomerListQuery) => {
  const { search, page, limit, status, sort } = query;

  const skip = (page - 1) * limit;

  // Escape special regex characters in user input.
  const searchRegex = search
    ? new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i")
    : undefined;

  const sortOptions: Record<
    AdminCustomerListQuery["sort"],
    Record<string, 1 | -1>
  > = {
    newest: {
      createdAt: -1,
      _id: -1,
    },

    oldest: {
      createdAt: 1,
      _id: 1,
    },

    "name-asc": {
      name: 1,
      _id: 1,
    },

    "name-desc": {
      name: -1,
      _id: -1,
    },

    "recently-updated": {
      updatedAt: -1,
      _id: -1,
    },
  };

  const filter: Record<string, unknown> = {};

  if (status !== undefined) {
    filter.status = status;
  }

  if (searchRegex) {
    filter.$or = [{ name: searchRegex }, { email: searchRegex }];
  }

  const [customers, total] = await Promise.all([
    Customer.find(filter)
      .select(
        "_id name email status emailVerifiedAt lastLoginAt createdAt updatedAt +passwordHash",
      )
      .sort(sortOptions[sort])
      .skip(skip)
      .limit(limit)
      .lean(),

    Customer.countDocuments(filter),
  ]);

  const customerIds = customers.map((customer) => customer._id);

  const identities = await CustomerIdentity.find({
    customerId: { $in: customerIds },
    provider: "google",
  })
    .select("customerId provider")
    .lean();

  const googleCustomerIds = new Set(
    identities.map((identity) => identity.customerId.toString()),
  );

  return {
    customers: customers.map((customer) => ({
      id: customer._id.toString(),
      name: customer.name,
      email: customer.email,
      status: customer.status,
      emailVerifiedAt: customer.emailVerifiedAt,
      lastLoginAt: customer.lastLoginAt,
      createdAt: customer.createdAt,
      updatedAt: customer.updatedAt,
      authMethods: {
        google: googleCustomerIds.has(customer._id.toString()),
        password: Boolean(customer.passwordHash),
      },
    })),

    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      hasNextPage: page * limit < total,
      hasPreviousPage: page > 1,
    },
  };
};

// 2. Get a single customer's details.
export const getAdminCustomerById = async (customerId: string) => {
  const customer = await Customer.findById(customerId)
    .select(
      "_id name email status emailVerifiedAt lastLoginAt createdAt updatedAt +passwordHash",
    )
    .lean();

  if (!customer) {
    throw new AppError("Customer not found", 404);
  }

  const googleIdentity = await CustomerIdentity.exists({
    customerId: customer._id,
    provider: "google",
  });

  return {
    id: customer._id.toString(),
    name: customer.name,
    email: customer.email,
    status: customer.status,
    emailVerifiedAt: customer.emailVerifiedAt,
    lastLoginAt: customer.lastLoginAt,
    createdAt: customer.createdAt,
    updatedAt: customer.updatedAt,
    authMethods: {
      google: Boolean(googleIdentity),
      password: Boolean(customer.passwordHash),
    },
  };
};

// 3. Update customer status safely.
export const updateAdminCustomerStatus = async (
  customerId: string,
  adminId: string,
  input: AdminUpdateCustomerStatusInput,
) => {
  const mongoSession = await mongoose.startSession();

  let updatedStatus: string | undefined;
  let revokedSessionsCount = 0;

  try {
    await mongoSession.withTransaction(async () => {
      const customer = await Customer.findById(customerId)
        .session(mongoSession)
        .select("_id status emailVerifiedAt")
        .lean();

      if (!customer) {
        throw new AppError("Customer not found", 404);
      }

      const currentStatus = customer.status;
      const nextStatus = input.status;

      // Prevent activating an account without verified email.
      if (
        nextStatus === "active" &&
        (!customer.emailVerifiedAt || currentStatus === "pending_verification")
      ) {
        throw new AppError(
          "Customer must complete email verification before activation",
          409,
        );
      }

      // No unnecessary database updates.
      if (currentStatus === nextStatus) {
        updatedStatus = currentStatus;
        return;
      }

      // Only active and suspended accounts can change status.
      if (currentStatus !== "active" && currentStatus !== "suspended") {
        throw new AppError("Customer status cannot be changed", 409);
      }

      const updatedCustomer = await Customer.findOneAndUpdate(
        {
          _id: customerId,
          status: currentStatus,
        },
        {
          $set: {
            status: nextStatus,
          },
        },
        {
          new: true,
          runValidators: true,
          session: mongoSession,
        },
      )
        .select("_id status")
        .lean();

      if (!updatedCustomer) {
        throw new AppError(
          "Customer status changed concurrently. Please try again.",
          409,
        );
      }

      // Immediately revoke all active sessions when suspended.

      if (nextStatus === "suspended") {
        const now = new Date();

        const sessionRevokeResult = await CustomerSession.updateMany(
          {
            customerId: customer._id,
            revokedAt: null,
            expiresAt: { $gt: now },
          },
          {
            $set: {
              revokedAt: now,
              previousRefreshTokenHash: null,
              encryptedSuccessorRefreshToken: null,
              refreshTokenRotatedAt: null,
              refreshRetryUntil: null,
            },
          },
          {
            session: mongoSession,
          },
        );

        revokedSessionsCount = sessionRevokeResult.modifiedCount;
      }

      // Record the administrative action in the same transaction.

      const auditLog = new AdminAuditLog({
        adminId,
        action: "customer.status_changed",
        targetType: "customer",
        targetId: customer._id,

        details: {
          previousStatus: currentStatus,
          newStatus: updatedCustomer.status,
          changedAt: new Date(),
          sessionsRevoked: revokedSessionsCount,
        },
      });

      await auditLog.save({
        session: mongoSession,
      });

      updatedStatus = updatedCustomer.status;
    });
  } finally {
    await mongoSession.endSession();
  }

  if (!updatedStatus) {
    throw new AppError("Customer status update failed", 500);
  }

  return {
    customerId,
    status: updatedStatus,
  };
};
