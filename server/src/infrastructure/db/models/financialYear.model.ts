import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IFinancialYear extends Document {
  companyId: Types.ObjectId;
  year: string;
  start: Date;
  end: Date;
  lockDate: Date | null;
}

const financialYearSchema = new Schema<IFinancialYear>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true },
    year: { type: String, required: true, trim: true },
    start: { type: Date, required: true },
    end: { type: Date, required: true },
    lockDate: { type: Date, default: null },
  },
  { timestamps: true },
);

financialYearSchema.index({ companyId: 1, year: 1 }, { unique: true });

export const FinancialYearModel = mongoose.model<IFinancialYear>(
  'FinancialYear',
  financialYearSchema,
);
