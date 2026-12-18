import { PartyModel, type PartyType } from '../models/party.model.js';
import type { TenantContext } from '../../../shared/types.js';
import type { PaginationQuery } from '../../../shared/pagination.js';

export const partyRepository = {
  async list(ctx: TenantContext, { page, limit, search }: PaginationQuery & { type?: PartyType }) {
    const filter: Record<string, unknown> = { companyId: ctx.companyId };
    if (search) filter.name = { $regex: search, $options: 'i' };
    const [items, total] = await Promise.all([
      PartyModel.find(filter)
        .sort({ name: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      PartyModel.countDocuments(filter),
    ]);
    return { items, total, page, limit };
  },

  async create(
    ctx: TenantContext,
    data: { type: PartyType; name: string; creditLimit: number; accountId: string; currency?: string },
  ) {
    return PartyModel.create({ companyId: ctx.companyId, ...data });
  },

  async update(ctx: TenantContext, id: string, data: { name?: string; creditLimit?: number }) {
    return PartyModel.findOneAndUpdate({ _id: id, companyId: ctx.companyId }, data, { new: true });
  },
};
