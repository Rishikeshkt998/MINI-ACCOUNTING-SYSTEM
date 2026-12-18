import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IItem extends Document {
  companyId: Types.ObjectId;
  name: string;
  price: number; // integer minor units
  vatRate: number; // percentage e.g. 5 or 0
}

const itemSchema = new Schema<IItem>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true },
    name: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    vatRate: { type: Number, required: true, default: 5, min: 0, max: 100 },
  },
  { timestamps: true },
);

itemSchema.index({ companyId: 1, name: 1 });

export const ItemModel = mongoose.model<IItem>('Item', itemSchema);
