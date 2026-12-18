import type { VoucherType } from '../../infrastructure/db/models/voucher.model.js';
import type { LedgerRowInput } from './validateBalance.js';
import { AppError } from '../../shared/AppError.js';

export interface SystemAccountsMap {
  sales: string;
  salesReturns: string;
  purchases: string;
  purchaseReturns: string;
  vatOutput: string;
  vatInput: string;
}

export interface BuildLedgerParams {
  type: VoucherType;
  partyAccountId?: string;
  partyId?: string;
  cashBankAccountId?: string;
  netMinor: number;
  vatMinor: number;
  totalMinor: number;
  journalRows?: Array<{ accountId: string; debit: number; credit: number }>;
  accounts: SystemAccountsMap;
}

export function buildLedgerRows(params: BuildLedgerParams): LedgerRowInput[] {
  const { type, partyAccountId, partyId, cashBankAccountId, netMinor, vatMinor, totalMinor, journalRows, accounts } =
    params;

  switch (type) {
    case 'SI': {
      if (!partyAccountId) throw new AppError('VALIDATION_ERROR', 'Customer account required', 400);
      const rows: LedgerRowInput[] = [
        { accountId: partyAccountId, partyId, debit: totalMinor, credit: 0 },
        { accountId: accounts.sales, debit: 0, credit: netMinor },
      ];
      if (vatMinor > 0) rows.push({ accountId: accounts.vatOutput, debit: 0, credit: vatMinor });
      return rows;
    }

    case 'PI': {
      if (!partyAccountId) throw new AppError('VALIDATION_ERROR', 'Supplier account required', 400);
      const rows: LedgerRowInput[] = [
        { accountId: accounts.purchases, debit: netMinor, credit: 0 },
        { accountId: partyAccountId, partyId, debit: 0, credit: totalMinor },
      ];
      if (vatMinor > 0) rows.push({ accountId: accounts.vatInput, debit: vatMinor, credit: 0 });
      return rows;
    }

    case 'RV': {
      if (!partyAccountId || !cashBankAccountId) {
        throw new AppError('VALIDATION_ERROR', 'Party and Cash/Bank account required', 400);
      }
      return [
        { accountId: cashBankAccountId, debit: totalMinor, credit: 0 },
        { accountId: partyAccountId, partyId, debit: 0, credit: totalMinor },
      ];
    }

    case 'PV': {
      if (!partyAccountId || !cashBankAccountId) {
        throw new AppError('VALIDATION_ERROR', 'Party and Cash/Bank account required', 400);
      }
      return [
        { accountId: partyAccountId, partyId, debit: totalMinor, credit: 0 },
        { accountId: cashBankAccountId, debit: 0, credit: totalMinor },
      ];
    }

    case 'CN': {
      if (!partyAccountId) throw new AppError('VALIDATION_ERROR', 'Customer account required', 400);
      const rows: LedgerRowInput[] = [
        { accountId: accounts.salesReturns, debit: netMinor, credit: 0 },
        { accountId: partyAccountId, partyId, debit: 0, credit: totalMinor },
      ];
      if (vatMinor > 0) rows.push({ accountId: accounts.vatOutput, debit: vatMinor, credit: 0 });
      return rows;
    }

    case 'DN': {
      if (!partyAccountId) throw new AppError('VALIDATION_ERROR', 'Supplier account required', 400);
      const rows: LedgerRowInput[] = [
        { accountId: partyAccountId, partyId, debit: totalMinor, credit: 0 },
        { accountId: accounts.purchaseReturns, debit: 0, credit: netMinor },
      ];
      if (vatMinor > 0) rows.push({ accountId: accounts.vatInput, debit: 0, credit: vatMinor });
      return rows;
    }

    case 'JV': {
      if (!journalRows || journalRows.length < 2) {
        throw new AppError('VALIDATION_ERROR', 'Journal requires at least 2 rows', 400);
      }
      return journalRows.map((r) => ({
        accountId: r.accountId,
        debit: r.debit,
        credit: r.credit,
      }));
    }
  }
}
