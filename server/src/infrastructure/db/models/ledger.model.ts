import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface ILedgerEntry extends Document {
  companyId: Types.ObjectId;
  branchId: Types.ObjectId;
  voucherId: Types.ObjectId;
  accountId: Types.ObjectId;
  partyId?: Types.ObjectId;
  date: Date;
  debit: number;
  credit: number;
  isReversal: boolean;
}

const ledgerEntrySchema = new Schema<ILedgerEntry>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true },
    voucherId: { type: Schema.Types.ObjectId, ref: 'Voucher', required: true },
    accountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
    partyId: { type: Schema.Types.ObjectId, ref: 'Party' },
    date: { type: Date, required: true },
    debit: { type: Number, required: true, min: 0 },
    credit: { type: Number, required: true, min: 0 },
    isReversal: { type: Boolean, default: false },
  },
  { timestamps: true },
);

ledgerEntrySchema.index({ branchId: 1, accountId: 1, date: 1 });
ledgerEntrySchema.index({ voucherId: 1 });
ledgerEntrySchema.index({ branchId: 1, date: 1 });

export const LedgerEntryModel = mongoose.model<ILedgerEntry>('LedgerEntry', ledgerEntrySchema);
