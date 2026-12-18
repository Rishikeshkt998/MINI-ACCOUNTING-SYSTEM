import mongoose, { Schema, type Document } from 'mongoose';

export interface ICompany extends Document {
  name: string;
  baseCurrency: string;
}

const companySchema = new Schema<ICompany>(
  {
    name: { type: String, required: true, trim: true },
    baseCurrency: { type: String, required: true, default: 'AED', uppercase: true },
  },
  { timestamps: true },
);

export const CompanyModel = mongoose.model<ICompany>('Company', companySchema);
