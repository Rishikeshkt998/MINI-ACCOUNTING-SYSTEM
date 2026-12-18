import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IMembership extends Document {
  userId: Types.ObjectId;
  companyId: Types.ObjectId;
  branchId: Types.ObjectId;
  roleId: Types.ObjectId;
}

const membershipSchema = new Schema<IMembership>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true },
    roleId: { type: Schema.Types.ObjectId, ref: 'Role', required: true },
  },
  { timestamps: true },
);

membershipSchema.index({ userId: 1, branchId: 1 }, { unique: true });

export const MembershipModel = mongoose.model<IMembership>('Membership', membershipSchema);
