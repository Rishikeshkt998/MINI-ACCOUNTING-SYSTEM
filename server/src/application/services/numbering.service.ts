import mongoose, { type ClientSession } from 'mongoose';
import { CounterModel } from '../../infrastructure/db/models/counter.model.js';

export interface NumberingInput {
  companyId: string;
  branchId: string;
  branchCode: string;
  type: string;
  fy: string;
}

export function formatVoucherNumber(
  branchCode: string,
  type: string,
  fy: string,
  seq: number,
): string {
  return `${branchCode.toUpperCase()}-${type.toUpperCase()}-${fy}-${String(seq).padStart(5, '0')}`;
}

export const numberingService = {
  async previewNextNumber(input: NumberingInput): Promise<string> {
    const existing = await CounterModel.findOne({
      companyId: input.companyId,
      branchId: input.branchId,
      type: input.type.toUpperCase(),
      fy: input.fy,
    }).lean();

    const nextSeq = (existing?.seq ?? 0) + 1;
    return formatVoucherNumber(input.branchCode, input.type, input.fy, nextSeq);
  },

  async allocateNextNumber(input: NumberingInput, session: ClientSession): Promise<string> {
    const counter = await CounterModel.findOneAndUpdate(
      {
        companyId: input.companyId,
        branchId: input.branchId,
        type: input.type.toUpperCase(),
        fy: input.fy,
      },
      { $inc: { seq: 1 } },
      { upsert: true, new: true, session },
    );

    return formatVoucherNumber(input.branchCode, input.type, input.fy, counter.seq);
  },

  async allocateWithRetry(input: NumberingInput, maxRetries = 10): Promise<string> {
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      const session = await mongoose.startSession();
      try {
        let result = '';
        await session.withTransaction(async () => {
          result = await this.allocateNextNumber(input, session);
        });
        return result;
      } catch (err: unknown) {
        const isTransient =
          typeof err === 'object' &&
          err !== null &&
          'hasErrorLabel' in err &&
          typeof (err as { hasErrorLabel: (l: string) => boolean }).hasErrorLabel === 'function' &&
          ((err as { hasErrorLabel: (l: string) => boolean }).hasErrorLabel('TransientTransactionError') ||
            (err as { hasErrorLabel: (l: string) => boolean }).hasErrorLabel('UnknownTransactionCommitResult'));
        const isDup =
          typeof err === 'object' && err !== null && 'code' in err && (err as { code: number }).code === 11000;
        if ((isTransient || isDup) && attempt < maxRetries - 1) {
          continue;
        }
        throw err;
      } finally {
        await session.endSession();
      }
    }
    throw new Error('Failed to allocate voucher number after retries');
  },
};
