import mongoose, { Schema } from "mongoose";

export const rentalRequestStatuses = [
  "pending",
  "confirmed",
  "rejected",
] as const;

export type RentalRequestStatus = (typeof rentalRequestStatuses)[number];

type RentalRequestRecord = {
  vehicleId: mongoose.Types.ObjectId;
  renterEmail: string;
  sellerEmail: string;
  vehicleMake: string;
  vehicleModel: string;
  vehicleLocation: string;
  vehicleImageUrl: string;
  startDate: Date;
  endDate: Date;
  nights: number;
  dailyRentalPrice: number;
  totalPrice: number;
  status: RentalRequestStatus;
  etat: 0 | 1;
  createdAt: Date;
  updatedAt: Date;
};

const RentalRequestSchema = new Schema<RentalRequestRecord>(
  {
    vehicleId: {
      type: Schema.Types.ObjectId,
      ref: "Vehicle",
      required: true,
      index: true,
    },
    renterEmail: { type: String, required: true, lowercase: true, trim: true },
    sellerEmail: { type: String, required: true, lowercase: true, trim: true },
    vehicleMake: { type: String, required: true },
    vehicleModel: { type: String, required: true },
    vehicleLocation: { type: String, required: true },
    vehicleImageUrl: { type: String, default: "" },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    nights: { type: Number, required: true, min: 1 },
    dailyRentalPrice: { type: Number, required: true, min: 1 },
    totalPrice: { type: Number, required: true, min: 1 },
    status: {
      type: String,
      enum: rentalRequestStatuses,
      default: "pending",
      required: true,
    },
    etat: { type: Number, enum: [0, 1], default: 0, required: true },
  },
  { timestamps: true },
);

RentalRequestSchema.index({ renterEmail: 1, createdAt: -1 });
RentalRequestSchema.index({ sellerEmail: 1, status: 1, createdAt: -1 });
RentalRequestSchema.index({ createdAt: -1 });

export default mongoose.models.RentalRequest ||
  mongoose.model<RentalRequestRecord>("RentalRequest", RentalRequestSchema);
