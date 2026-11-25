import mongoose, { Schema } from "mongoose";
import {
  complaintCategories,
  complaintStatuses,
  type ComplaintCategory,
  type ComplaintStatus,
} from "@/lib/complaints";

type ComplaintRecord = {
  userEmail: string;
  userName: string;
  category: ComplaintCategory;
  description: string;
  vehicleId: mongoose.Types.ObjectId | null;
  status: ComplaintStatus;
  adminResponse: string | null;
  createdAt: Date;
  updatedAt: Date;
};

const ComplaintSchema = new Schema<ComplaintRecord>(
  {
    userEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    userName: { type: String, required: true, trim: true, maxlength: 100 },
    category: { type: String, required: true, enum: complaintCategories },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 2000,
    },
    vehicleId: {
      type: Schema.Types.ObjectId,
      ref: "Vehicle",
      default: null,
    },
    status: {
      type: String,
      enum: complaintStatuses,
      default: "received",
      required: true,
    },
    adminResponse: { type: String, default: null, maxlength: 2000 },
  },
  { timestamps: true },
);

ComplaintSchema.index({ userEmail: 1, createdAt: -1 });

export default mongoose.models.Complaint ||
  mongoose.model<ComplaintRecord>("Complaint", ComplaintSchema);
