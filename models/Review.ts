import mongoose, { Schema } from "mongoose";

type ReviewRecord = {
  vehicleId: mongoose.Types.ObjectId;
  userEmail: string;
  userName: string;
  rating: number;
  comment: string;
  createdAt: Date;
  updatedAt: Date;
};

const ReviewSchema = new Schema<ReviewRecord>(
  {
    vehicleId: {
      type: Schema.Types.ObjectId,
      ref: "Vehicle",
      required: true,
    },
    userEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    userName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    rating: { type: Number, required: true, min: 1, max: 5 },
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

ReviewSchema.index({ vehicleId: 1, userEmail: 1 }, { unique: true });
ReviewSchema.index({ vehicleId: 1, createdAt: -1 });

export default mongoose.models.Review ||
  mongoose.model<ReviewRecord>("Review", ReviewSchema);
