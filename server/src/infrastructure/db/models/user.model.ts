import mongoose, { Schema, type Document } from 'mongoose';

export interface IUser extends Document {
  email: string;
  passwordHash: string;
  name: string;
  isActive: boolean;
  refreshTokenHash?: string | null;
}

const userSchema = new Schema<IUser>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    isActive: { type: Boolean, default: true },
    refreshTokenHash: { type: String, default: null },
  },
  { timestamps: true },
);

export const UserModel = mongoose.model<IUser>('User', userSchema);
