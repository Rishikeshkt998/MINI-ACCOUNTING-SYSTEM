import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type AccountGroup = 'Asset' | 'Liability' | 'Equity' | 'Income' | 'Expense';

export interface IAccount extends Document {
  companyId: Types.ObjectId;
  code: string;
  name: string;
  group: AccountGroup;
  isSystem: boolean;
}

const accountSchema = new Schema<IAccount>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true },
    code: { type: String, required: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    group: {
      type: String,
      enum: ['Asset', 'Liability', 'Equity', 'Income', 'Expense'],
      required: true,
    },
    isSystem: { type: Boolean, default: false },
  },
  { timestamps: true },
);

accountSchema.index({ companyId: 1, code: 1 }, { unique: true });

export const AccountModel = mongoose.model<IAccount>('Account', accountSchema);
