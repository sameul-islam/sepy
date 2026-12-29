import mongoose, { type InferSchemaType, type Model } from "mongoose";

const adminAuditLogSchema = new mongoose.Schema(
  {
    adminId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    action: {
      type: String,
      enum: [
        "customer.status_changed",
        "customer.deleted",
        "order.verified",
        "order.cancelled",
        "order.expired",
      ],
      required: true,
    },

    targetType: {
      type: String,
      enum: ["customer", "order"],
      required: true,
    },

    targetId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },

    details: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
  },
  {
    timestamps: {
      createdAt: true,
      updatedAt: false,
    },
    versionKey: false,
  },
);

// Efficient chronological audit history.
adminAuditLogSchema.index({
  createdAt: -1,
  _id: -1,
});

// Filter audit history by action.
adminAuditLogSchema.index({
  action: 1,
  createdAt: -1,
});

// Find actions performed by a particular admin.
adminAuditLogSchema.index({
  adminId: 1,
  createdAt: -1,
});

// Find history related to a specific customer or order.
adminAuditLogSchema.index({
  targetId: 1,
  createdAt: -1,
});

export type AdminAuditLogDocument = InferSchemaType<typeof adminAuditLogSchema>;

const AdminAuditLog =
  (mongoose.models.AdminAuditLog as Model<AdminAuditLogDocument> | undefined) ??
  mongoose.model<AdminAuditLogDocument>("AdminAuditLog", adminAuditLogSchema);

export default AdminAuditLog;
