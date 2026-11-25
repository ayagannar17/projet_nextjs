import mongoose, { Schema, Document } from "mongoose";
import { userStatuses, type UserStatus } from "@/lib/user-status";

export interface IUser extends Document {
  name: string;
  email: string;
  phone: string;
  city: string;
  password: string;
  createdAt: Date;
  status?: UserStatus;
}

const UserSchema: Schema = new Schema({
  name: {
    type: String,
    required: [true, "Please provide a name"],
    trim: true,
    maxlength: 80,
  },
  phone: {
    type: String,
    trim: true,
    maxlength: 25,
    default: "",
  },
  city: {
    type: String,
    trim: true,
    maxlength: 80,
    default: "",
  },
  email: {
    type: String,
    required: [true, "Please provide an email"],
    unique: true,
    lowercase: true,
  },
  password: {
    type: String,
    required: [true, "Please provide a password"],
    minlength: 6,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  status: {
    type: String,
    enum: userStatuses,
    default: "active",
    required: true,
  },
});

export default mongoose.models.User || mongoose.model<IUser>("User", UserSchema);