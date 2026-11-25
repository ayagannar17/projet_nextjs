import mongoose, { Schema } from "mongoose";

type FavoriteRecord = {
  userEmail: string;
  vehicleId: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

const FavoriteSchema = new Schema<FavoriteRecord>(
  {
    userEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    vehicleId: {
      type: Schema.Types.ObjectId,
      ref: "Vehicle",
      required: true,
    },
  },
  { timestamps: true },
);

FavoriteSchema.index({ userEmail: 1, vehicleId: 1 }, { unique: true });

export default mongoose.models.Favorite ||
  mongoose.model<FavoriteRecord>("Favorite", FavoriteSchema);
