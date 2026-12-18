import mongoose from 'mongoose';
import { LedgerEntryModel } from '../models/ledger.model.js';
import { VoucherModel } from '../models/voucher.model.js';
import type { TenantContext } from '../../../shared/types.js';

export const reportRepository = {
  async getStatement(
    ctx: TenantContext,
    params: { accountId?: string; partyId?: string; from?: Date; to?: Date },
  ) {
    const baseMatch: Record<string, unknown> = {
      companyId: new mongoose.Types.ObjectId(ctx.companyId),
      branchId: new mongoose.Types.ObjectId(ctx.branchId),
    };
    if (params.accountId) baseMatch.accountId = new mongoose.Types.ObjectId(params.accountId);
    if (params.partyId) baseMatch.partyId = new mongoose.Types.ObjectId(params.partyId);

    let openingBalance = 0;
    if (params.from) {
      const [opening] = await LedgerEntryModel.aggregate([
        { $match: { ...baseMatch, date: { $lt: params.from } } },
        {
          $group: {
            _id: null,
            debit: { $sum: '$debit' },
            credit: { $sum: '$credit' },
          },
        },
      ]);
      if (opening) {
        openingBalance = opening.debit - opening.credit;
      }
    }

    const rangeMatch: Record<string, unknown> = { ...baseMatch };
    if (params.from || params.to) {
      const dateFilter: Record<string, Date> = {};
      if (params.from) dateFilter.$gte = params.from;
      if (params.to) dateFilter.$lte = params.to;
      rangeMatch.date = dateFilter;
    }

    const rows = await LedgerEntryModel.find(rangeMatch)
      .sort({ date: 1, createdAt: 1 })
      .populate('voucherId', 'number type narration')
      .populate('accountId', 'code name')
      .lean();

    let running = openingBalance;
    const formattedRows = rows.map((r) => {
      running += r.debit - r.credit;
      return {
        ...r,
        runningBalance: running,
      };
    });

    return {
      openingBalance,
      rows: formattedRows,
      closingBalance: running,
    };
  },

  async getTrialBalance(ctx: TenantContext, allBranches = false) {
    const match: Record<string, unknown> = {
      companyId: new mongoose.Types.ObjectId(ctx.companyId),
    };
    if (!allBranches) {
      match.branchId = new mongoose.Types.ObjectId(ctx.branchId);
    }

    const rows = await LedgerEntryModel.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$accountId',
          debit: { $sum: '$debit' },
          credit: { $sum: '$credit' },
        },
      },
      {
        $lookup: {
          from: 'accounts',
          localField: '_id',
          foreignField: '_id',
          as: 'account',
        },
      },
      { $unwind: '$account' },
      {
        $project: {
          accountId: '$_id',
          code: '$account.code',
          name: '$account.name',
          group: '$account.group',
          debit: 1,
          credit: 1,
        },
      },
      { $sort: { code: 1 } },
    ]);

    const totalDebit = rows.reduce((s, r) => s + r.debit, 0);
    const totalCredit = rows.reduce((s, r) => s + r.credit, 0);

    return { rows, totalDebit, totalCredit, balanced: totalDebit === totalCredit };
  },

  async getDayBook(ctx: TenantContext, params: { from?: Date; to?: Date; type?: string }) {
    const match: Record<string, unknown> = {
      companyId: ctx.companyId,
      branchId: ctx.branchId,
    };
    if (params.type) match.type = params.type;
    if (params.from || params.to) {
      const dateFilter: Record<string, Date> = {};
      if (params.from) dateFilter.$gte = params.from;
      if (params.to) dateFilter.$lte = params.to;
      match.date = dateFilter;
    }

    return VoucherModel.find(match)
      .sort({ date: -1, createdAt: -1 })
      .populate('partyId', 'name')
      .lean();
  },
};
