import mongoose, { Schema } from "mongoose";

export const purchaseRequestStatuses = [
  "pending",
  "accepted",
  "rejected",
] as const;

export type PurchaseRequestStatus = (typeof purchaseRequestStatuses)[number];

type PurchaseRequestRecord = {
  vehicleId: mongoose.Types.ObjectId;
  buyerEmail: string;
  sellerEmail: string;
  vehicleMake: string;
  vehicleModel: string;
  vehicleLocation: string;
  vehicleImageUrl: string;
  price: number;
  status: PurchaseRequestStatus;
  etat: 0 | 1;
  createdAt: Date;
  updatedAt: Date;
};

const PurchaseRequestSchema = new Schema<PurchaseRequestRecord>(
  {
    vehicleId: {
      type: Schema.Types.ObjectId,
      ref: "Vehicle",
      required: true,
      index: true,
    },
    buyerEmail: { type: String, required: true, lowercase: true, trim: true },
    sellerEmail: { type: String, required: true, lowercase: true, trim: true },
    vehicleMake: { type: String, required: true },
    vehicleModel: { type: String, required: true },
    vehicleLocation: { type: String, required: true },
    vehicleImageUrl: { type: String, default: "" },
    price: { type: Number, required: true, min: 1 },
    status: {
      type: String,
      enum: purchaseRequestStatuses,
      default: "pending",
      required: true,
    },
    etat: { type: Number, enum: [0, 1], default: 0, required: true },
  },
  { timestamps: true },
);

PurchaseRequestSchema.index({ buyerEmail: 1, createdAt: -1 });
PurchaseRequestSchema.index({ sellerEmail: 1, status: 1, createdAt: -1 });
PurchaseRequestSchema.index({ createdAt: -1 });

export default mongoose.models.PurchaseRequest ||
  mongoose.model<PurchaseRequestRecord>(
    "PurchaseRequest",
    PurchaseRequestSchema,
  );
