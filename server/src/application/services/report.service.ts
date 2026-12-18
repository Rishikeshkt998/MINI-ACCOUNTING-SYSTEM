import type { TenantContext } from '../../shared/types.js';
import { reportRepository } from '../../infrastructure/db/repositories/report.repository.js';

export const reportService = {
  async statement(
    ctx: TenantContext,
    params: { accountId?: string; partyId?: string; from?: string; to?: string },
  ) {
    return reportRepository.getStatement(ctx, {
      accountId: params.accountId,
      partyId: params.partyId,
      from: params.from ? new Date(params.from) : undefined,
      to: params.to ? new Date(params.to) : undefined,
    });
  },

  async trialBalance(ctx: TenantContext, allBranches = false) {
    return reportRepository.getTrialBalance(ctx, allBranches);
  },

  async dayBook(ctx: TenantContext, params: { from?: string; to?: string; type?: string }) {
    return reportRepository.getDayBook(ctx, {
      from: params.from ? new Date(params.from) : undefined,
      to: params.to ? new Date(params.to) : undefined,
      type: params.type,
    });
  },

  async pnl(ctx: TenantContext, allBranches = false) {
    const tb = await reportRepository.getTrialBalance(ctx, allBranches);
    const income = tb.rows.filter((r) => r.group === 'Income');
    const expenses = tb.rows.filter((r) => r.group === 'Expense');

    const totalIncome = income.reduce((s, r) => s + (r.credit - r.debit), 0);
    const totalExpenses = expenses.reduce((s, r) => s + (r.debit - r.credit), 0);

    return {
      income,
      expenses,
      totalIncome,
      totalExpenses,
      netProfit: totalIncome - totalExpenses,
    };
  },

  async balanceSheet(ctx: TenantContext, allBranches = false) {
    const tb = await reportRepository.getTrialBalance(ctx, allBranches);
    const assets = tb.rows.filter((r) => r.group === 'Asset');
    const liabilities = tb.rows.filter((r) => r.group === 'Liability');
    const equity = tb.rows.filter((r) => r.group === 'Equity');

    const pnl = await this.pnl(ctx, allBranches);
    const totalAssets = assets.reduce((s, r) => s + (r.debit - r.credit), 0);
    const totalLiabilities = liabilities.reduce((s, r) => s + (r.credit - r.debit), 0);
    const totalEquity = equity.reduce((s, r) => s + (r.credit - r.debit), 0) + pnl.netProfit;

    return {
      assets,
      liabilities,
      equity,
      currentYearProfit: pnl.netProfit,
      totalAssets,
      totalLiabilitiesAndEquity: totalLiabilities + totalEquity,
    };
  },

  toCsv(rows: Array<Record<string, unknown>>): string {
    if (rows.length === 0) return '';
    const headers = Object.keys(rows[0]);
    const lines = [
      headers.join(','),
      ...rows.map((r) => headers.map((h) => JSON.stringify(r[h] ?? '')).join(',')),
    ];
    return lines.join('\n');
  },
};
