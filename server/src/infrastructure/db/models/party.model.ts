import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type PartyType = 'Customer' | 'Supplier';

export interface IParty extends Document {
  companyId: Types.ObjectId;
  type: PartyType;
  name: string;
  creditLimit: number; // integer minor units
  accountId: Types.ObjectId;
  currency: string;
}

const partySchema = new Schema<IParty>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true },
    type: { type: String, enum: ['Customer', 'Supplier'], required: true },
    name: { type: String, required: true, trim: true },
    creditLimit: { type: Number, default: 0, min: 0 },
    accountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    currency: { type: String, default: 'AED', uppercase: true },
  },
  { timestamps: true },
);

partySchema.index({ companyId: 1, name: 1 });

export const PartyModel = mongoose.model<IParty>('Party', partySchema);
