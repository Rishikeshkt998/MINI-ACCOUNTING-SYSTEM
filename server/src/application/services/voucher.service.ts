import mongoose from 'mongoose';
import { calculateInvoiceTotals } from '@mini-accounting/shared';
import type { TenantContext } from '../../shared/types.js';
import { AppError } from '../../shared/AppError.js';
import { BranchModel } from '../../infrastructure/db/models/branch.model.js';
import { AccountModel } from '../../infrastructure/db/models/account.model.js';
import { PartyModel } from '../../infrastructure/db/models/party.model.js';
import { FinancialYearModel } from '../../infrastructure/db/models/financialYear.model.js';
import { numberingService } from './numbering.service.js';
import { ledgerRepository } from '../../infrastructure/db/repositories/ledger.repository.js';
import { auditRepository } from '../../infrastructure/db/repositories/audit.repository.js';
import { voucherRepository, type VoucherListFilters } from '../../infrastructure/db/repositories/voucher.repository.js';
import { buildLedgerRows, type SystemAccountsMap } from '../../domain/voucher/builders.js';
import { validateBalance } from '../../domain/voucher/validateBalance.js';
import type { VoucherType } from '../../infrastructure/db/models/voucher.model.js';

async function getSystemAccounts(companyId: string): Promise<SystemAccountsMap> {
  const accounts = await AccountModel.find({ companyId, isSystem: true }).lean();
  const byCode = new Map(accounts.map((a) => [a.code, String(a._id)]));
  const required = ['4001', '4002', '5001', '5002', '2100', '1200'];
  for (const code of required) {
    if (!byCode.has(code)) {
      throw new AppError('CONFIG_ERROR', `System account ${code} not found`, 500);
    }
  }
  return {
    sales: byCode.get('4001')!,
    salesReturns: byCode.get('4002')!,
    purchases: byCode.get('5001')!,
    purchaseReturns: byCode.get('5002')!,
    vatOutput: byCode.get('2100')!,
    vatInput: byCode.get('1200')!,
  };
}

async function checkPeriodLock(companyId: string, date: Date): Promise<string> {
  const fy = await FinancialYearModel.findOne({
    companyId,
    start: { $lte: date },
    end: { $gte: date },
  }).lean();

  if (!fy) {
    throw new AppError('PERIOD_NOT_FOUND', 'No financial year covers this date', 422);
  }
  if (fy.lockDate && date <= fy.lockDate) {
    throw new AppError('PERIOD_LOCKED', 'Cannot post or edit on or before period lock date', 422);
  }
  return fy.year;
}

export interface CreateVoucherInput {
  type: VoucherType;
  date: string;
  partyId?: string;
  cashBankAccountId?: string;
  linkedVoucherId?: string;
  lines: Array<{ itemId?: string; description?: string; qty: number; rateMinor: number; discPct?: number; vatPct?: number }>;
  journalRows: Array<{ accountId: string; debit: number; credit: number; narration?: string }>;
  amountMinor?: number;
  narration?: string;
  post: boolean;
  idempotencyKey?: string;
  ip?: string;
}

export const voucherService = {
  async previewNextNumber(ctx: TenantContext, type: VoucherType, fy = '2026') {
    const branch = await BranchModel.findById(ctx.branchId).lean();
    if (!branch) throw new AppError('NOT_FOUND', 'Branch not found', 404);
    return numberingService.previewNextNumber({
      companyId: ctx.companyId,
      branchId: ctx.branchId,
      branchCode: branch.code,
      type,
      fy,
    });
  },

  async create(ctx: TenantContext, input: CreateVoucherInput) {
    const date = new Date(input.date);
    const fy = await checkPeriodLock(ctx.companyId, date);
    const branch = await BranchModel.findById(ctx.branchId).lean();
    if (!branch) throw new AppError('NOT_FOUND', 'Branch not found', 404);

    let partyAccountId: string | undefined;
    if (input.partyId) {
      const party = await PartyModel.findOne({ _id: input.partyId, companyId: ctx.companyId }).lean();
      if (!party) throw new AppError('NOT_FOUND', 'Party not found', 404);
      partyAccountId = String(party.accountId);
    }

    const calculated = calculateInvoiceTotals(input.lines);
    const totalMinor =
      input.type === 'RV' || input.type === 'PV'
        ? (input.amountMinor ?? calculated.totalMinor)
        : input.type === 'JV'
          ? input.journalRows.reduce((s, r) => s + r.debit, 0)
          : calculated.totalMinor;

    const totals = {
      netMinor: calculated.netMinor,
      vatMinor: calculated.vatMinor,
      totalMinor,
    };

    const sysAccounts = await getSystemAccounts(ctx.companyId);
    const ledgerRows = buildLedgerRows({
      type: input.type,
      partyAccountId,
      partyId: input.partyId,
      cashBankAccountId: input.cashBankAccountId,
      netMinor: totals.netMinor,
      vatMinor: totals.vatMinor,
      totalMinor: totals.totalMinor,
      journalRows: input.journalRows,
      accounts: sysAccounts,
    });

    if (input.post) {
      validateBalance(ledgerRows);
    }

    const session = await mongoose.startSession();
    try {
      let createdVoucherId = '';
      await session.withTransaction(async () => {
        const number = await numberingService.allocateNextNumber(
          {
            companyId: ctx.companyId,
            branchId: ctx.branchId,
            branchCode: branch.code,
            type: input.type,
            fy,
          },
          session,
        );

        const mappedLines = input.lines.map((l, idx) => ({
          ...l,
          discPct: l.discPct ?? 0,
          vatPct: l.vatPct ?? 0,
          netMinor: calculated.lines[idx].netMinor,
          vatMinor: calculated.lines[idx].vatMinor,
          totalMinor: calculated.lines[idx].totalMinor,
        }));

        const voucher = await voucherRepository.create(
          {
            companyId: new mongoose.Types.ObjectId(ctx.companyId),
            branchId: new mongoose.Types.ObjectId(ctx.branchId),
            number,
            type: input.type,
            date,
            partyId: input.partyId ? new mongoose.Types.ObjectId(input.partyId) : undefined,
            cashBankAccountId: input.cashBankAccountId
              ? new mongoose.Types.ObjectId(input.cashBankAccountId)
              : undefined,
            linkedVoucherId: input.linkedVoucherId
              ? new mongoose.Types.ObjectId(input.linkedVoucherId)
              : undefined,
            lines: mappedLines as never,
            journalRows: input.journalRows as never,
            totals,
            narration: input.narration,
            status: input.post ? 'Posted' : 'Draft',
            version: 1,
            ...(input.idempotencyKey ? { idempotencyKey: input.idempotencyKey } : {}),
            createdBy: new mongoose.Types.ObjectId(ctx.userId),
          },
          session,
        );

        createdVoucherId = voucher.id;

        if (input.post) {
          await ledgerRepository.insertMany(ctx, voucher.id, date, ledgerRows, false, session);
        }

        await auditRepository.append(
          ctx,
          {
            action: input.post ? 'voucher.post' : 'voucher.create_draft',
            entityType: 'Voucher',
            entityId: voucher.id,
            ip: input.ip,
            before: null,
            after: voucher.toObject() as unknown as Record<string, unknown>,
          },
          session,
        );
      });

      return this.getById(ctx, createdVoucherId);
    } finally {
      await session.endSession();
    }
  },

  async edit(ctx: TenantContext, id: string, input: Omit<CreateVoucherInput, 'type' | 'post'> & { version: number }) {
    const date = new Date(input.date);
    await checkPeriodLock(ctx.companyId, date);

    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const existing = await voucherRepository.findByIdWithVersion(ctx, id, input.version, session);
        if (!existing) {
          throw new AppError('CONFLICT', 'Voucher not found or version mismatch', 409);
        }
        if (existing.status === 'Cancelled') {
          throw new AppError('INVALID_STATE', 'Cannot edit a cancelled voucher', 422);
        }

        const before = existing.toObject() as unknown as Record<string, unknown>;
        let partyAccountId: string | undefined;
        if (input.partyId) {
          const party = await PartyModel.findOne({ _id: input.partyId, companyId: ctx.companyId }).lean();
          if (!party) throw new AppError('NOT_FOUND', 'Party not found', 404);
          partyAccountId = String(party.accountId);
        }

        const calculated = calculateInvoiceTotals(input.lines);
        const totalMinor =
          existing.type === 'RV' || existing.type === 'PV'
            ? (input.amountMinor ?? calculated.totalMinor)
            : existing.type === 'JV'
              ? input.journalRows.reduce((s, r) => s + r.debit, 0)
              : calculated.totalMinor;

        const totals = { netMinor: calculated.netMinor, vatMinor: calculated.vatMinor, totalMinor };
        const sysAccounts = await getSystemAccounts(ctx.companyId);
        const ledgerRows = buildLedgerRows({
          type: existing.type,
          partyAccountId,
          partyId: input.partyId,
          cashBankAccountId: input.cashBankAccountId,
          netMinor: totals.netMinor,
          vatMinor: totals.vatMinor,
          totalMinor: totals.totalMinor,
          journalRows: input.journalRows,
          accounts: sysAccounts,
        });
        validateBalance(ledgerRows);

        existing.date = date;
        existing.totals = totals;
        existing.narration = input.narration;
        existing.version += 1;
        existing.status = 'Posted';
        await existing.save({ session });

        await ledgerRepository.deleteByVoucher(ctx, existing.id, session);
        await ledgerRepository.insertMany(ctx, existing.id, date, ledgerRows, false, session);

        await auditRepository.append(
          ctx,
          {
            action: 'voucher.edit',
            entityType: 'Voucher',
            entityId: existing.id,
            ip: input.ip,
            before,
            after: existing.toObject() as unknown as Record<string, unknown>,
          },
          session,
        );
      });

      return this.getById(ctx, id);
    } finally {
      await session.endSession();
    }
  },

  async cancel(ctx: TenantContext, id: string, reason: string, ip?: string) {
    const hasReceipt = await voucherRepository.hasLinkedReceipt(ctx, id);
    if (hasReceipt) {
      throw new AppError('LINKED_RECEIPT', 'Cannot cancel voucher with linked receipt', 422);
    }

    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const existing = await voucherRepository.findById(ctx, id);
        if (!existing) throw new AppError('NOT_FOUND', 'Voucher not found', 404);
        if (existing.status !== 'Posted') {
          throw new AppError('INVALID_STATE', 'Only posted vouchers can be cancelled', 422);
        }

        const before = existing.toObject() as unknown as Record<string, unknown>;
        const originalRows = await ledgerRepository.findByVoucher(ctx, existing.id);
        const reversalRows = originalRows.map((r) => ({
          accountId: String((r.accountId as { _id?: unknown })._id ?? r.accountId),
          partyId: r.partyId ? String(r.partyId) : undefined,
          debit: r.credit,
          credit: r.debit,
        }));

        existing.status = 'Cancelled';
        existing.cancelReason = reason;
        await existing.save({ session });

        await ledgerRepository.insertMany(ctx, existing.id, existing.date, reversalRows, true, session);
        await auditRepository.append(
          ctx,
          {
            action: 'voucher.cancel',
            entityType: 'Voucher',
            entityId: existing.id,
            ip,
            before,
            after: existing.toObject() as unknown as Record<string, unknown>,
          },
          session,
        );
      });

      return this.getById(ctx, id);
    } finally {
      await session.endSession();
    }
  },

  async deleteDraft(ctx: TenantContext, id: string, ip?: string) {
    const deleted = await voucherRepository.deleteDraft(ctx, id);
    if (!deleted) {
      throw new AppError('NOT_FOUND', 'Draft voucher not found', 404);
    }
    await auditRepository.append(ctx, {
      action: 'voucher.delete_draft',
      entityType: 'Voucher',
      entityId: id,
      ip,
      before: deleted.toObject() as unknown as Record<string, unknown>,
      after: null,
    });
    return { ok: true };
  },

  async list(ctx: TenantContext, filters: VoucherListFilters) {
    return voucherRepository.list(ctx, filters);
  },

  async getById(ctx: TenantContext, id: string) {
    const voucher = await voucherRepository.findById(ctx, id);
    if (!voucher) throw new AppError('NOT_FOUND', 'Voucher not found', 404);
    const [ledgerEntries, auditLogs] = await Promise.all([
      ledgerRepository.findByVoucher(ctx, voucher.id),
      auditRepository.listByEntity(ctx, voucher.id),
    ]);
    return { voucher, ledgerEntries, auditLogs };
  },
};
