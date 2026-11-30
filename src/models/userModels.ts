import { Schema, model } from "mongoose";

interface IUser {
  userName: string;
  email: string;
  password: string;
  createdAt: Date;
  updatedAt: Date;
  passwordResetToken?: string | undefined;
  passwordResetExpiresAt?: Date | undefined;
  refreshToken?: string | undefined;
  refreshTokenExpiresAt?: Date | undefined;
  emailVerificationToken?: string | undefined;
  emailVerificationExpiresAt?: Date | undefined;
  pendingEmail?: string | undefined;
  role: "user" | "admin";
  tokenVersion: number;
}

const userSchema = new Schema<IUser>(
  {
    userName: { type: String, required: [true, "name is requied"], trim: true },
    email: {
      type: String,
      required: [true, "email is required"],
      unique: true,
      trim: true,
      lowercase: true,
    },
    password: {
      type: String,
      required: [true, "password is required"],
      select: false,
    },
    refreshToken: { type: String, select: false },
    refreshTokenExpiresAt: { type: Date, select: false },
    passwordResetToken: { type: String, select: false },
    passwordResetExpiresAt: { type: Date, select: false },
    emailVerificationToken: { type: String, select: false },
    emailVerificationExpiresAt: { type: Date, select: false },
    pendingEmail: { type: String, select: false, trim: true },
    role: { type: String, enum: ["user", "admin"], default: "user" },
    tokenVersion: { type: Number, default: 0, select: false },
  },
  { timestamps: true },
);

export const User = model<IUser>("User", userSchema);
