import { describe, it, expect } from 'vitest';
import { calculateInvoiceTotals, fromMinorUnits } from '../src/money.js';

describe('Money calculations — worked example', () => {
  it('computes net 1492.22, VAT 74.61, total 1566.83 for Item A and Item B', () => {
    const result = calculateInvoiceTotals([
      // Item A: 10 x 125.50, 5% discount, 5% VAT
      { qty: 10, rateMinor: 12550, discPct: 5, vatPct: 5 },
      // Item B: 3 x 99.99, 0% discount, 5% VAT
      { qty: 3, rateMinor: 9999, discPct: 0, vatPct: 5 },
    ]);

    expect(result.lines).toHaveLength(2);
    expect(fromMinorUnits(result.lines[0].netMinor)).toBe('1192.25');
    expect(fromMinorUnits(result.lines[0].vatMinor)).toBe('59.61');
    expect(fromMinorUnits(result.lines[0].totalMinor)).toBe('1251.86');

    expect(fromMinorUnits(result.lines[1].netMinor)).toBe('299.97');
    expect(fromMinorUnits(result.lines[1].vatMinor)).toBe('15.00');
    expect(fromMinorUnits(result.lines[1].totalMinor)).toBe('314.97');

    expect(fromMinorUnits(result.netMinor)).toBe('1492.22');
    expect(fromMinorUnits(result.vatMinor)).toBe('74.61');
    expect(fromMinorUnits(result.totalMinor)).toBe('1566.83');
  });
});
