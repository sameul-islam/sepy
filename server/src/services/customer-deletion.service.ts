import mongoose from "mongoose";

import Customer from "../models/Customer.js";
import CustomerIdentity from "../models/CustomerIdentity.js";
import CustomerSession from "../models/CustomerSession.js";
import CustomerEmailVerification from "../models/CustomerEmailVerification.js";
import CustomerPasswordReset from "../models/CustomerPasswordReset.js";
import CustomerEmailChange from "../models/CustomerEmailChange.js";
import GoogleOAuthTransaction from "../models/GoogleOAuthTransaction.js";
import AdminAuditLog from "../models/AdminAuditLog.js";

import AppError from "../utils/AppError.js";

export const deleteAdminCustomer = async (
  customerId: string,
  adminId: string,
) => {
  const mongoSession = await mongoose.startSession();

  let deletionResult:
    | {
        customerId: string;
        deletedRecords: {
          customer: number;
          customerIdentity: number;
          customerSession: number;
          customerEmailVerification: number;
          customerPasswordReset: number;
          customerEmailChange: number;
          googleOAuthTransaction: number;
        };
      }
    | undefined;

  try {
    await mongoSession.withTransaction(async () => {
      const customer = await Customer.findById(customerId)
        .select("_id status")
        .session(mongoSession)
        .lean();

      if (!customer) {
        throw new AppError("Customer not found", 404);
      }

      const customerSessions = await CustomerSession.find({
        customerId: customer._id,
      })
        .select("_id")
        .session(mongoSession)
        .lean();

      const sessionIds = customerSessions.map((item) => item._id);

      const identityResult = await CustomerIdentity.deleteMany(
        { customerId: customer._id },
        { session: mongoSession },
      );

      const sessionResult = await CustomerSession.deleteMany(
        { customerId: customer._id },
        { session: mongoSession },
      );

      const verificationResult = await CustomerEmailVerification.deleteMany(
        { customerId: customer._id },
        { session: mongoSession },
      );

      const passwordResetResult = await CustomerPasswordReset.deleteMany(
        { customerId: customer._id },
        { session: mongoSession },
      );

      const emailChangeResult = await CustomerEmailChange.deleteMany(
        { customerId: customer._id },
        { session: mongoSession },
      );

      const oauthResult = await GoogleOAuthTransaction.deleteMany(
        {
          $or: [
            { customerId: customer._id },
            { customerSessionId: { $in: sessionIds } },
          ],
        },
        { session: mongoSession },
      );

      const customerResult = await Customer.deleteOne(
        { _id: customer._id },
        { session: mongoSession },
      );

      if (customerResult.deletedCount !== 1) {
        throw new AppError("Customer deletion failed. Please try again.", 409);
      }

      const deletedRecords = {
        customer: customerResult.deletedCount,
        customerIdentity: identityResult.deletedCount,
        customerSession: sessionResult.deletedCount,
        customerEmailVerification: verificationResult.deletedCount,
        customerPasswordReset: passwordResetResult.deletedCount,
        customerEmailChange: emailChangeResult.deletedCount,
        googleOAuthTransaction: oauthResult.deletedCount,
      };

      const deletedAt = new Date();

      const auditLog = new AdminAuditLog({
        adminId,
        action: "customer.deleted",
        targetType: "customer",
        targetId: customer._id,
        details: {
          previousStatus: customer.status,
          deletedAt,
          deletedRecords,
        },
      });

      await auditLog.save({
        session: mongoSession,
      });

      deletionResult = {
        customerId: customer._id.toString(),
        deletedRecords,
      };
    });
  } finally {
    await mongoSession.endSession();
  }

  if (!deletionResult) {
    throw new AppError("Customer deletion failed", 500);
  }

  return deletionResult;
};
