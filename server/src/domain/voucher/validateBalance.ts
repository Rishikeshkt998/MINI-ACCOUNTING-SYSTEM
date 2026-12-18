import { AppError } from '../../shared/AppError.js';

export interface LedgerRowInput {
  accountId: string;
  partyId?: string;
  debit: number;
  credit: number;
}

export function validateBalance(rows: LedgerRowInput[]): void {
  if (rows.length < 2) {
    throw new AppError('UNBALANCED_VOUCHER', 'Voucher must have at least two ledger rows', 422);
  }

  let totalDebit = 0;
  let totalCredit = 0;
  for (const row of rows) {
    if (row.debit < 0 || row.credit < 0) {
      throw new AppError('INVALID_AMOUNT', 'Debit and credit cannot be negative', 422);
    }
    totalDebit += row.debit;
    totalCredit += row.credit;
  }

  if (totalDebit <= 0 || totalDebit !== totalCredit) {
    throw new AppError(
      'UNBALANCED_VOUCHER',
      `Debit (${totalDebit}) must equal Credit (${totalCredit})`,
      422,
    );
  }
}
