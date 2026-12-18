import type { ClientSession } from 'mongoose';
import { AuditLogModel } from '../models/audit.model.js';
import type { TenantContext } from '../../../shared/types.js';
import type { PaginationQuery } from '../../../shared/pagination.js';

export const auditRepository = {
  async append(
    ctx: TenantContext,
    entry: {
      action: string;
      entityType: string;
      entityId: string;
      ip?: string;
      before: Record<string, unknown> | null;
      after: Record<string, unknown> | null;
    },
    session?: ClientSession,
  ) {
    return AuditLogModel.create(
      [
        {
          companyId: ctx.companyId,
          branchId: ctx.branchId,
          who: ctx.userId,
          at: new Date(),
          action: entry.action,
          entityType: entry.entityType,
          entityId: entry.entityId,
          ip: entry.ip ?? '',
          before: entry.before,
          after: entry.after,
        },
      ],
      session ? { session } : undefined,
    );
  },

  async list(ctx: TenantContext, { page, limit }: PaginationQuery & { entityId?: string }) {
    const filter: Record<string, unknown> = { companyId: ctx.companyId, branchId: ctx.branchId };
    const [items, total] = await Promise.all([
      AuditLogModel.find(filter)
        .sort({ at: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('who', 'name email')
        .lean(),
      AuditLogModel.countDocuments(filter),
    ]);
    return { items, total, page, limit };
  },

  async listByEntity(ctx: TenantContext, entityId: string) {
    return AuditLogModel.find({
      companyId: ctx.companyId,
      branchId: ctx.branchId,
      entityId,
    })
      .sort({ at: -1 })
      .populate('who', 'name email')
      .lean();
  },
};
