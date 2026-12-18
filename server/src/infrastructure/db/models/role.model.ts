import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IRole extends Document {
  companyId: Types.ObjectId;
  name: string;
  permissions: string[];
}

const roleSchema = new Schema<IRole>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true },
    name: { type: String, required: true, trim: true },
    permissions: { type: [String], default: [] },
  },
  { timestamps: true },
);

roleSchema.index({ companyId: 1, name: 1 }, { unique: true });

export const RoleModel = mongoose.model<IRole>('Role', roleSchema);
