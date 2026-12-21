import mongoose, { Schema } from "mongoose";
import {
  vehicleFuels,
  vehicleListingTypes,
  vehicleTransmissions,
  type VehicleInput,
} from "@/lib/vehicle-validation";
import type { CarPriceEstimateDefaults } from "@/lib/car-price-estimator";
import {
  vehicleModerationStatuses,
  type VehicleModerationStatus,
} from "@/lib/vehicle-moderation";

type VehicleRecord = VehicleInput & {
  sellerEmail: string;
  demoKey?: string;
  priceEstimate?: CarPriceEstimateDefaults;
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

const CarPriceEstimateReferenceSchema = new Schema<
  CarPriceEstimateDefaults["reference"]
>(
  {
    datasetId: { type: Number, min: 1 },
    datasetPrice: { type: Number, min: 0 },
    manufacturer: { type: String, required: true, maxlength: 50 },
    model: { type: String, required: true, maxlength: 100 },
    year: { type: Number, required: true, min: 1939, max: 2100 },
    sameMake: { type: Boolean, required: true },
    sameModel: { type: Boolean, required: true },
  },
  { _id: false },
);

const CarPriceEstimateSchema = new Schema<CarPriceEstimateDefaults>(
  {
    levy: { type: Number, min: 0, max: 100_000 },
    manufacturer: { type: String, required: true, trim: true, maxlength: 50 },
    model: { type: String, required: true, trim: true, maxlength: 100 },
    year: { type: Number, required: true, min: 1939, max: 2100 },
    category: { type: String, required: true, maxlength: 40 },
    leatherInterior: { type: String, required: true, enum: ["No", "Yes"] },
    fuelType: { type: String, required: true, maxlength: 30 },
    engineVolume: { type: Number, required: true, min: 0, max: 20 },
    turbo: { type: Boolean, required: true },
    mileage: { type: Number, required: true, min: 0, max: 2_000_000 },
    cylinders: { type: Number, required: true, min: 1, max: 16 },
    gearboxType: { type: String, required: true, maxlength: 30 },
    driveWheels: { type: String, required: true, maxlength: 10 },
    doors: { type: String, required: true, maxlength: 10 },
    wheel: { type: String, required: true, maxlength: 30 },
    color: { type: String, required: true, maxlength: 30 },
    airbags: { type: Number, required: true, min: 0, max: 16 },
    reference: {
      type: CarPriceEstimateReferenceSchema,
      required: true,
    },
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
    priceEstimate: { type: CarPriceEstimateSchema, default: undefined },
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
    !cachedVehicleModel.schema.path("priceEstimate") ||
    !cachedVehicleModel.schema.path("soldByPurchaseRequestId") ||
    !cachedVehicleModel.schema.path("rentalReservations") ||
    !cachedModerationSupportsPending
  )
) {
  // Next.js dev reload can retain a model compiled against the older schema.
  mongoose.deleteModel("Vehicle");
}

export default mongoose.models.Vehicle ||
  mongoose.model<VehicleRecord>("Vehicle", VehicleSchema);
