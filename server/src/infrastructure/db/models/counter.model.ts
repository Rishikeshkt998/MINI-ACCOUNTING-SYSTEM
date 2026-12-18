import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface ICounter extends Document {
  companyId: Types.ObjectId;
  branchId: Types.ObjectId;
  type: string;
  fy: string;
  seq: number;
}

const counterSchema = new Schema<ICounter>({
  companyId: { type: Schema.Types.ObjectId, required: true },
  branchId: { type: Schema.Types.ObjectId, required: true },
  type: { type: String, required: true, uppercase: true },
  fy: { type: String, required: true },
  seq: { type: Number, required: true, default: 0 },
});

counterSchema.index({ companyId: 1, branchId: 1, type: 1, fy: 1 }, { unique: true });

export const CounterModel = mongoose.model<ICounter>('Counter', counterSchema);
