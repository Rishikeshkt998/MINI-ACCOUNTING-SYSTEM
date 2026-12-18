import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type VoucherType = 'SI' | 'PI' | 'RV' | 'PV' | 'JV' | 'CN' | 'DN';
export type VoucherStatus = 'Draft' | 'Posted' | 'Cancelled';

export interface IVoucherLine {
  itemId?: Types.ObjectId;
  description?: string;
  qty: number;
  rateMinor: number;
  discPct: number;
  vatPct: number;
  netMinor: number;
  vatMinor: number;
  totalMinor: number;
}

export interface IJournalRow {
  accountId: Types.ObjectId;
  debit: number;
  credit: number;
  narration?: string;
}

export interface IVoucher extends Document {
  companyId: Types.ObjectId;
  branchId: Types.ObjectId;
  number: string;
  type: VoucherType;
  date: Date;
  partyId?: Types.ObjectId;
  cashBankAccountId?: Types.ObjectId;
  linkedVoucherId?: Types.ObjectId;
  lines: IVoucherLine[];
  journalRows: IJournalRow[];
  totals: {
    netMinor: number;
    vatMinor: number;
    totalMinor: number;
  };
  narration?: string;
  status: VoucherStatus;
  cancelReason?: string;
  version: number;
  idempotencyKey?: string;
  createdBy: Types.ObjectId;
}

const voucherSchema = new Schema<IVoucher>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true },
    number: { type: String, required: true },
    type: { type: String, enum: ['SI', 'PI', 'RV', 'PV', 'JV', 'CN', 'DN'], required: true },
    date: { type: Date, required: true },
    partyId: { type: Schema.Types.ObjectId, ref: 'Party' },
    cashBankAccountId: { type: Schema.Types.ObjectId, ref: 'Account' },
    linkedVoucherId: { type: Schema.Types.ObjectId, ref: 'Voucher' },
    lines: [
      {
        itemId: { type: Schema.Types.ObjectId, ref: 'Item' },
        description: { type: String },
        qty: { type: Number, required: true },
        rateMinor: { type: Number, required: true },
        discPct: { type: Number, default: 0 },
        vatPct: { type: Number, default: 0 },
        netMinor: { type: Number, required: true },
        vatMinor: { type: Number, required: true },
        totalMinor: { type: Number, required: true },
      },
    ],
    journalRows: [
      {
        accountId: { type: Schema.Types.ObjectId, ref: 'Account', required: true },
        debit: { type: Number, default: 0 },
        credit: { type: Number, default: 0 },
        narration: { type: String },
      },
    ],
    totals: {
      netMinor: { type: Number, default: 0 },
      vatMinor: { type: Number, default: 0 },
      totalMinor: { type: Number, default: 0 },
    },
    narration: { type: String },
    status: { type: String, enum: ['Draft', 'Posted', 'Cancelled'], default: 'Draft' },
    cancelReason: { type: String },
    version: { type: Number, default: 1 },
    idempotencyKey: { type: String },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

voucherSchema.index({ branchId: 1, number: 1 }, { unique: true });
voucherSchema.index({ branchId: 1, type: 1, date: -1 });
voucherSchema.index({ branchId: 1, status: 1, date: -1 });
voucherSchema.index(
  { branchId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } },
);

export const VoucherModel = mongoose.model<IVoucher>('Voucher', voucherSchema);
