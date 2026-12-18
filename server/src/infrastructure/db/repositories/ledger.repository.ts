import type { ClientSession } from 'mongoose';
import { LedgerEntryModel } from '../models/ledger.model.js';
import type { TenantContext } from '../../../shared/types.js';
import type { LedgerRowInput } from '../../../domain/voucher/validateBalance.js';

export const ledgerRepository = {
  async insertMany(
    ctx: TenantContext,
    voucherId: string,
    date: Date,
    rows: LedgerRowInput[],
    isReversal = false,
    session?: ClientSession,
  ) {
    const docs = rows.map((r) => ({
      companyId: ctx.companyId,
      branchId: ctx.branchId,
      voucherId,
      accountId: r.accountId,
      partyId: r.partyId,
      date,
      debit: r.debit,
      credit: r.credit,
      isReversal,
    }));
    return LedgerEntryModel.insertMany(docs, session ? { session } : {});
  },

  async deleteByVoucher(ctx: TenantContext, voucherId: string, session?: ClientSession) {
    return LedgerEntryModel.deleteMany(
      { companyId: ctx.companyId, branchId: ctx.branchId, voucherId },
      session ? { session } : undefined,
    );
  },

  async findByVoucher(ctx: TenantContext, voucherId: string) {
    return LedgerEntryModel.find({
      companyId: ctx.companyId,
      branchId: ctx.branchId,
      voucherId,
    })
      .populate('accountId', 'code name group')
      .lean();
  },
};
