import { BranchModel } from '../models/branch.model.js';
import type { TenantContext } from '../../../shared/types.js';

export const branchRepository = {
  async list(ctx: TenantContext) {
    return BranchModel.find({ companyId: ctx.companyId }).sort({ code: 1 }).lean();
  },

  async create(ctx: TenantContext, data: { name: string; code: string; currency: string }) {
    return BranchModel.create({ companyId: ctx.companyId, ...data });
  },

  async update(ctx: TenantContext, id: string, data: { name?: string; isActive?: boolean }) {
    return BranchModel.findOneAndUpdate({ _id: id, companyId: ctx.companyId }, data, { new: true });
  },
};
