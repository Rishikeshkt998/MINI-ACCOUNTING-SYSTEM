import { Decimal } from 'decimal.js';

/**
 * Money utilities using integer minor units (e.g. fils/cents) and Decimal.js
 * with half-up rounding. Never use JS float arithmetic on money.
 */
Decimal.set({ rounding: Decimal.ROUND_HALF_UP });

export type MinorUnits = number;

export interface InvoiceLineInput {
  qty: number;
  rateMinor: MinorUnits;
  discPct?: number;
  vatPct?: number;
}

export interface CalculatedLine {
  lineAmountMinor: MinorUnits;
  discountMinor: MinorUnits;
  netMinor: MinorUnits;
  vatMinor: MinorUnits;
  totalMinor: MinorUnits;
}

export interface InvoiceTotals {
  lines: CalculatedLine[];
  netMinor: MinorUnits;
  vatMinor: MinorUnits;
  totalMinor: MinorUnits;
}

export function toMinorUnits(amount: number | string | Decimal): MinorUnits {
  return new Decimal(amount).times(100).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toNumber();
}

export function fromMinorUnits(minor: MinorUnits): string {
  return new Decimal(minor).div(100).toFixed(2);
}

export function roundHalfUp(value: Decimal.Value): MinorUnits {
  return new Decimal(value).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toNumber();
}

export function calculateLine(input: InvoiceLineInput): CalculatedLine {
  const lineAmountMinor = roundHalfUp(new Decimal(input.qty).times(input.rateMinor));
  const discountMinor = roundHalfUp(
    new Decimal(lineAmountMinor).times(input.discPct ?? 0).div(100),
  );
  const netMinor = lineAmountMinor - discountMinor;
  const vatMinor = roundHalfUp(new Decimal(netMinor).times(input.vatPct ?? 0).div(100));
  const totalMinor = netMinor + vatMinor;

  return {
    lineAmountMinor,
    discountMinor,
    netMinor,
    vatMinor,
    totalMinor,
  };
}

export function calculateInvoiceTotals(inputs: InvoiceLineInput[]): InvoiceTotals {
  const lines = inputs.map(calculateLine);
  let netMinor = 0;
  let vatMinor = 0;
  let totalMinor = 0;

  for (const line of lines) {
    netMinor += line.netMinor;
    vatMinor += line.vatMinor;
    totalMinor += line.totalMinor;
  }

  return { lines, netMinor, vatMinor, totalMinor };
}

/** Strip thousand separators and anything that is not a digit or dot. */
export function stripSeparators(value: string): string {
  const cleaned = value.replace(/,/g, '').replace(/[^0-9.]/g, '');
  const firstDot = cleaned.indexOf('.');
  if (firstDot === -1) return cleaned;
  return cleaned.slice(0, firstDot + 1) + cleaned.slice(firstDot + 1).replace(/\./g, '');
}

/** Format a raw numeric string with thousand separators for display. */
export function formatWithSeparators(raw: string): string {
  const cleaned = stripSeparators(raw);
  if (!cleaned) return '';
  const [intPart, decPart] = cleaned.split('.');
  const intFormatted = (intPart || '0').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return decPart !== undefined ? `${intFormatted}.${decPart}` : intFormatted;
}
