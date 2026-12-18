import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IBranch extends Document {
  companyId: Types.ObjectId;
  name: string;
  code: string;
  currency: string;
  isActive: boolean;
}

const branchSchema = new Schema<IBranch>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true },
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, trim: true, uppercase: true },
    currency: { type: String, required: true, default: 'AED', uppercase: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

branchSchema.index({ companyId: 1, code: 1 }, { unique: true });

export const BranchModel = mongoose.model<IBranch>('Branch', branchSchema);
