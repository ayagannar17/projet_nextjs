import mongoose, { Schema } from "mongoose";
import {
  vehicleFuels,
  vehicleListingTypes,
  vehicleTransmissions,
  type VehicleInput,
} from "@/lib/vehicle-validation";
import {
  vehicleModerationStatuses,
  type VehicleModerationStatus,
} from "@/lib/vehicle-moderation";

type VehicleRecord = VehicleInput & {
  sellerEmail: string;
  demoKey?: string;
  soldByPurchaseRequestId?: mongoose.Types.ObjectId;
  rentalReservations: {
    bookingId: mongoose.Types.ObjectId;
    startDate: Date;
    endDate: Date;
  }[];
  moderationStatus?: VehicleModerationStatus;
  createdAt: Date;
  updatedAt: Date;
};

const RentalReservationSchema = new Schema<VehicleRecord["rentalReservations"][number]>(
  {
    bookingId: {
      type: Schema.Types.ObjectId,
      ref: "RentalRequest",
      required: true,
    },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
  },
  { _id: false },
);

const VehicleSchema = new Schema<VehicleRecord>(
  {
    sellerEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    make: { type: String, required: true, trim: true, maxlength: 50 },
    model: { type: String, required: true, trim: true, maxlength: 60 },
    year: { type: Number, required: true, min: 1950 },
    mileage: { type: Number, required: true, min: 0, max: 1_000_000 },
    fuel: { type: String, required: true, enum: vehicleFuels },
    transmission: {
      type: String,
      required: true,
      enum: vehicleTransmissions,
    },
    listingType: {
      type: String,
      required: true,
      enum: vehicleListingTypes,
      default: "sale",
    },
    price: {
      type: Number,
      min: 1,
      max: 100_000_000,
      default: null,
    },
    dailyRentalPrice: {
      type: Number,
      min: 1,
      max: 100_000_000,
      default: null,
    },
    location: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, required: true, trim: true, maxlength: 2000 },
    imageUrl: { type: String, trim: true, maxlength: 2048, default: "" },
    demoKey: { type: String, trim: true, maxlength: 50 },
    soldByPurchaseRequestId: {
      type: Schema.Types.ObjectId,
      ref: "PurchaseRequest",
    },
    rentalReservations: { type: [RentalReservationSchema], default: [] },
    moderationStatus: {
      type: String,
      enum: vehicleModerationStatuses,
      default: "pending",
      required: true,
    },
  },
  { timestamps: true },
);

VehicleSchema.index({ sellerEmail: 1, createdAt: -1 });
VehicleSchema.index(
  { sellerEmail: 1, demoKey: 1 },
  {
    unique: true,
    partialFilterExpression: { demoKey: { $type: "string" } },
  },
);

const cachedVehicleModel = mongoose.models.Vehicle;
const cachedModerationStatusPath =
  cachedVehicleModel?.schema.path("moderationStatus");
const cachedModerationStatusEnum = cachedModerationStatusPath?.options.enum;
const cachedModerationSupportsPending =
  cachedModerationStatusPath?.options.default === "pending" &&
  Array.isArray(cachedModerationStatusEnum) &&
  cachedModerationStatusEnum.includes("pending");
if (
  cachedVehicleModel &&
  (!cachedVehicleModel.schema.path("demoKey") ||
    !cachedVehicleModel.schema.path("listingType") ||
    !cachedVehicleModel.schema.path("dailyRentalPrice") ||
  !cachedVehicleModel.schema.path("soldByPurchaseRequestId") ||
  !cachedVehicleModel.schema.path("rentalReservations") ||
  !cachedModerationSupportsPending)
) {
  // Next.js dev reload can retain a model compiled against the older schema.
  mongoose.deleteModel("Vehicle");
}

export default mongoose.models.Vehicle ||
  mongoose.model<VehicleRecord>("Vehicle", VehicleSchema);
