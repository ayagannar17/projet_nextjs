import mongoose, { Schema } from "mongoose";

export const vehicleFeedbackTypes = ["sale", "rent"] as const;

export type VehicleFeedbackType = (typeof vehicleFeedbackTypes)[number];

type VehicleFeedbackRecord = {
  vehicleId: mongoose.Types.ObjectId;
  userEmail: string;
  userName: string;
  offerType: VehicleFeedbackType;
  vehicleMake: string;
  vehicleModel: string;
  vehicleLocation: string;
  comment: string;
  createdAt: Date;
  updatedAt: Date;
};

const VehicleFeedbackSchema = new Schema<VehicleFeedbackRecord>(
  {
    vehicleId: {
      type: Schema.Types.ObjectId,
      ref: "Vehicle",
      required: true,
    },
    userEmail: { type: String, required: true, lowercase: true, trim: true },
    userName: { type: String, required: true, trim: true, maxlength: 100 },
    offerType: { type: String, enum: vehicleFeedbackTypes, required: true },
    vehicleMake: { type: String, required: true },
    vehicleModel: { type: String, required: true },
    vehicleLocation: { type: String, required: true },
    comment: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 1000,
    },
  },
  { timestamps: true },
);

VehicleFeedbackSchema.index(
  { vehicleId: 1, userEmail: 1, offerType: 1 },
  { unique: true },
);
VehicleFeedbackSchema.index({ createdAt: -1 });

export default mongoose.models.VehicleFeedback ||
  mongoose.model<VehicleFeedbackRecord>(
    "VehicleFeedback",
    VehicleFeedbackSchema,
  );
