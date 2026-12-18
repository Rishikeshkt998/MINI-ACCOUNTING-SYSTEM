import { AccountModel, type AccountGroup } from '../models/account.model.js';
import type { TenantContext } from '../../../shared/types.js';
import type { PaginationQuery } from '../../../shared/pagination.js';

export const accountRepository = {
  async list(ctx: TenantContext, { page, limit, search }: PaginationQuery) {
    const filter: Record<string, unknown> = { companyId: ctx.companyId };
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { code: { $regex: search, $options: 'i' } },
      ];
    }
    const [items, total] = await Promise.all([
      AccountModel.find(filter)
        .sort({ code: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      AccountModel.countDocuments(filter),
    ]);
    return { items, total, page, limit };
  },

  async create(
    ctx: TenantContext,
    data: { code: string; name: string; group: AccountGroup; isSystem?: boolean },
  ) {
    return AccountModel.create({ companyId: ctx.companyId, ...data });
  },

  async update(ctx: TenantContext, id: string, data: { name?: string }) {
    return AccountModel.findOneAndUpdate({ _id: id, companyId: ctx.companyId }, data, { new: true });
  },
};
