import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface ITax extends Document {
  companyId: Types.ObjectId;
  name: string;
  rate: number;
}

const taxSchema = new Schema<ITax>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true },
    name: { type: String, required: true, trim: true },
    rate: { type: Number, required: true, min: 0, max: 100 },
  },
  { timestamps: true },
);

taxSchema.index({ companyId: 1, name: 1 });

export const TaxModel = mongoose.model<ITax>('Tax', taxSchema);
