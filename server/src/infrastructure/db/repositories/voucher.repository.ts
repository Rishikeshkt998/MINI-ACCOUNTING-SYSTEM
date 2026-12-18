import type { ClientSession } from 'mongoose';
import { VoucherModel, type IVoucher, type VoucherType, type VoucherStatus } from '../models/voucher.model.js';
import type { TenantContext } from '../../../shared/types.js';
import type { PaginationQuery } from '../../../shared/pagination.js';

export interface VoucherListFilters extends PaginationQuery {
  type?: VoucherType;
  status?: VoucherStatus;
  partyId?: string;
  from?: string;
  to?: string;
}

export const voucherRepository = {
  async findById(ctx: TenantContext, id: string) {
    return VoucherModel.findOne({ _id: id, companyId: ctx.companyId, branchId: ctx.branchId });
  },

  async findByIdWithVersion(ctx: TenantContext, id: string, version: number, session?: ClientSession) {
    return VoucherModel.findOne(
      { _id: id, companyId: ctx.companyId, branchId: ctx.branchId, version },
      null,
      session ? { session } : undefined,
    );
  },

  async hasLinkedReceipt(ctx: TenantContext, voucherId: string) {
    const count = await VoucherModel.countDocuments({
      companyId: ctx.companyId,
      branchId: ctx.branchId,
      linkedVoucherId: voucherId,
      status: { $ne: 'Cancelled' },
    });
    return count > 0;
  },

  async list(ctx: TenantContext, filters: VoucherListFilters) {
    const query: Record<string, unknown> = { companyId: ctx.companyId, branchId: ctx.branchId };
    if (filters.type) query.type = filters.type;
    if (filters.status) query.status = filters.status;
    if (filters.partyId) query.partyId = filters.partyId;
    if (filters.from || filters.to) {
      const dateFilter: Record<string, Date> = {};
      if (filters.from) dateFilter.$gte = new Date(filters.from);
      if (filters.to) dateFilter.$lte = new Date(filters.to);
      query.date = dateFilter;
    }
    if (filters.search) {
      query.number = { $regex: filters.search, $options: 'i' };
    }

    const [items, total] = await Promise.all([
      VoucherModel.find(query)
        .sort({ date: -1, createdAt: -1 })
        .skip((filters.page - 1) * filters.limit)
        .limit(filters.limit)
        .populate('partyId', 'name type')
        .populate('createdBy', 'name email')
        .lean(),
      VoucherModel.countDocuments(query),
    ]);

    return { items, total, page: filters.page, limit: filters.limit };
  },

  async create(data: Partial<IVoucher>, session?: ClientSession) {
    const [doc] = await VoucherModel.create([data], session ? { session } : undefined);
    return doc;
  },

  async deleteDraft(ctx: TenantContext, id: string) {
    return VoucherModel.findOneAndDelete({
      _id: id,
      companyId: ctx.companyId,
      branchId: ctx.branchId,
      status: 'Draft',
    });
  },
};
