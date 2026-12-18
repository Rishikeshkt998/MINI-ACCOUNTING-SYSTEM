import { ItemModel } from '../models/item.model.js';
import type { TenantContext } from '../../../shared/types.js';
import type { PaginationQuery } from '../../../shared/pagination.js';

export const itemRepository = {
  async list(ctx: TenantContext, { page, limit, search }: PaginationQuery) {
    const filter: Record<string, unknown> = { companyId: ctx.companyId };
    if (search) filter.name = { $regex: search, $options: 'i' };
    const [items, total] = await Promise.all([
      ItemModel.find(filter)
        .sort({ name: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      ItemModel.countDocuments(filter),
    ]);
    return { items, total, page, limit };
  },

  async create(ctx: TenantContext, data: { name: string; price: number; vatRate: number }) {
    return ItemModel.create({ companyId: ctx.companyId, ...data });
  },

  async update(ctx: TenantContext, id: string, data: { name?: string; price?: number; vatRate?: number }) {
    return ItemModel.findOneAndUpdate({ _id: id, companyId: ctx.companyId }, data, { new: true });
  },
};
