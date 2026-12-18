import { z } from 'zod';

const lineSchema = z.object({
  itemId: z.string().optional(),
  description: z.string().optional(),
  qty: z.number().positive(),
  rateMinor: z.number().int().min(0),
  discPct: z.number().min(0).max(100).default(0),
  vatPct: z.number().min(0).max(100).default(0),
});

const journalRowSchema = z.object({
  accountId: z.string().min(1),
  debit: z.number().int().min(0),
  credit: z.number().int().min(0),
  narration: z.string().optional(),
});

export const createVoucherSchema = z.object({
  body: z.object({
    type: z.enum(['SI', 'PI', 'RV', 'PV', 'JV', 'CN', 'DN']),
    date: z.string().datetime(),
    partyId: z.string().optional(),
    cashBankAccountId: z.string().optional(),
    linkedVoucherId: z.string().optional(),
    lines: z.array(lineSchema).default([]),
    journalRows: z.array(journalRowSchema).default([]),
    amountMinor: z.number().int().positive().optional(),
    narration: z.string().optional(),
    post: z.boolean().default(true),
  }),
});

export const editVoucherSchema = z.object({
  body: z.object({
    version: z.number().int().positive(),
    date: z.string().datetime(),
    partyId: z.string().optional(),
    cashBankAccountId: z.string().optional(),
    lines: z.array(lineSchema).default([]),
    journalRows: z.array(journalRowSchema).default([]),
    amountMinor: z.number().int().positive().optional(),
    narration: z.string().optional(),
  }),
});

export const cancelVoucherSchema = z.object({
  body: z.object({
    reason: z.string().min(1),
  }),
});
