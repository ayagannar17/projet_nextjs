import mongoose, { Schema } from "mongoose";
import {
  vehicleFuels,
  vehicleTransmissions,
} from "@/lib/vehicle-validation";
import { vehicleSortOptions } from "@/lib/vehicle-search";
import type { VehicleSearchCriteria } from "@/lib/vehicle-search";

type SavedSearchRecord = {
  userEmail: string;
  name: string;
  criteria: VehicleSearchCriteria;
  createdAt: Date;
  updatedAt: Date;
};

const SearchCriteriaSchema = new Schema<VehicleSearchCriteria>(
  {
    offerType: { type: String, enum: ["sale", "rent"], default: "sale" },
    search: { type: String, trim: true, maxlength: 80, default: "" },
    make: { type: String, trim: true, maxlength: 50, default: "" },
    location: { type: String, trim: true, maxlength: 80, default: "" },
    minPrice: { type: Number, min: 1, max: 100_000_000, default: null },
    maxPrice: { type: Number, min: 1, max: 100_000_000, default: null },
    minYear: { type: Number, min: 1950, max: 2100, default: null },
    maxYear: { type: Number, min: 1950, max: 2100, default: null },
    fuel: { type: String, enum: vehicleFuels, default: null },
    transmission: { type: String, enum: vehicleTransmissions, default: null },
    sort: { type: String, enum: vehicleSortOptions, default: "recent" },
  },
  { _id: false },
);

const SavedSearchSchema = new Schema<SavedSearchRecord>(
  {
    userEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    criteria: { type: SearchCriteriaSchema, required: true },
  },
  { timestamps: true },
);

SavedSearchSchema.index({ userEmail: 1, createdAt: -1 });

export default mongoose.models.SavedSearch ||
  mongoose.model<SavedSearchRecord>("SavedSearch", SavedSearchSchema);
