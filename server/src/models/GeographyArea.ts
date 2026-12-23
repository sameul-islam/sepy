import mongoose, { type InferSchemaType, type Model } from "mongoose";

const geographyAreaSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 32,
    },

    level: {
      type: String,
      enum: [
        "division",
        "district",
        "upazila",
        "city_corporation",
        "metro_thana",
      ],
      required: true,
    },

    parentCode: {
      type: String,
      trim: true,
      uppercase: true,
      default: null,
    },

    name: {
      local: {
        type: String,
        required: true,
        trim: true,
        maxlength: 150,
      },

      en: {
        type: String,
        required: true,
        trim: true,
        maxlength: 150,
      },
    },

    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 180,
    },

    isActive: {
      type: Boolean,
      required: true,
      default: true,
    },

    sortOrder: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
      validate: Number.isSafeInteger,
    },

    source: {
      type: String,
      enum: ["open_admin_data", "admin"],
      required: true,
      default: "admin",
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

geographyAreaSchema.index({ code: 1 }, { unique: true });

geographyAreaSchema.index({
  parentCode: 1,
  level: 1,
  isActive: 1,
  sortOrder: 1,
});

geographyAreaSchema.index({
  level: 1,
  isActive: 1,
  sortOrder: 1,
});

export type GeographyAreaDocument = InferSchemaType<typeof geographyAreaSchema>;

const GeographyArea =
  (mongoose.models.GeographyArea as Model<GeographyAreaDocument> | undefined) ??
  mongoose.model<GeographyAreaDocument>("GeographyArea", geographyAreaSchema);

export default GeographyArea;
