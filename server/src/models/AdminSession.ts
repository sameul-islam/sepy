import mongoose, { type InferSchemaType, type Model } from "mongoose";

const adminSessionSchema = new mongoose.Schema(
  {
    adminId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    // Hash of the currently valid refresh token.
    refreshTokenHash: {
      type: String,
      required: true,
      unique: true,
      select: false,
    },

    // Hash of the immediately previous refresh token.
    // Used only for bounded refresh recovery.
    previousRefreshTokenHash: {
      type: String,
      default: null,
      select: false,
    },

    // AES-256-GCM encrypted successor refresh token.
    // Plaintext refresh tokens must never be stored.
    encryptedSuccessorRefreshToken: {
      type: String,
      default: null,
      select: false,
    },

    // Timestamp of the most recent successful rotation.
    refreshTokenRotatedAt: {
      type: Date,
      default: null,
    },

    // Absolute end of the recovery window.
    // Repeated retries must never extend this deadline.
    refreshRetryUntil: {
      type: Date,
      default: null,
    },

    expiresAt: {
      type: Date,
      required: true,
    },

    revokedAt: {
      type: Date,
      default: null,
    },

    lastUsedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

// Used to locate a session during the bounded recovery window.
adminSessionSchema.index({ previousRefreshTokenHash: 1 });

// MongoDB automatically removes expired sessions.
// Authentication logic must still check expiresAt explicitly.
adminSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type AdminSessionDocument = InferSchemaType<typeof adminSessionSchema>;

const AdminSession =
  (mongoose.models.AdminSession as Model<AdminSessionDocument> | undefined) ??
  mongoose.model<AdminSessionDocument>("AdminSession", adminSessionSchema);

export default AdminSession;
