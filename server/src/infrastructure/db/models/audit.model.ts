import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IAuditLog extends Document {
  companyId: Types.ObjectId;
  branchId: Types.ObjectId;
  who: Types.ObjectId;
  at: Date;
  action: string;
  entityType: string;
  entityId: Types.ObjectId;
  ip: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
}

const auditLogSchema = new Schema<IAuditLog>({
  companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true },
  branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true },
  who: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  at: { type: Date, default: Date.now },
  action: { type: String, required: true },
  entityType: { type: String, required: true },
  entityId: { type: Schema.Types.ObjectId, required: true },
  ip: { type: String, default: '' },
  before: { type: Schema.Types.Mixed, default: null },
  after: { type: Schema.Types.Mixed, default: null },
});

auditLogSchema.index({ entityId: 1, at: -1 });
auditLogSchema.index({ branchId: 1, at: -1 });

export const AuditLogModel = mongoose.model<IAuditLog>('AuditLog', auditLogSchema);
