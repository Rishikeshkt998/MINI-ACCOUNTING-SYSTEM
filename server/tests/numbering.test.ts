import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { numberingService } from '../src/application/services/numbering.service.js';

let replSet: MongoMemoryReplSet;
const companyId = new mongoose.Types.ObjectId().toString();
const branchId = new mongoose.Types.ObjectId().toString();

describe('Numbering Service', () => {
  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    await mongoose.connect(replSet.getUri());
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await replSet.stop();
  });

  beforeEach(async () => {
    await mongoose.connection.dropDatabase();
  });

  it('previews next number without consuming it', async () => {
    const p1 = await numberingService.previewNextNumber({
      companyId,
      branchId,
      branchCode: 'DXB',
      type: 'SI',
      fy: '2026',
    });
    const p2 = await numberingService.previewNextNumber({
      companyId,
      branchId,
      branchCode: 'DXB',
      type: 'SI',
      fy: '2026',
    });
    expect(p1).toBe('DXB-SI-2026-00001');
    expect(p2).toBe('DXB-SI-2026-00001');
  });

  it('issues 20 unique consecutive numbers under 20 parallel saves', async () => {
    const tasks = Array.from({ length: 20 }, () =>
      numberingService.allocateWithRetry({
        companyId,
        branchId,
        branchCode: 'DXB',
        type: 'SI',
        fy: '2026',
      }),
    );

    const numbers = await Promise.all(tasks);
    const unique = new Set(numbers);
    expect(unique.size).toBe(20);

    const sorted = [...numbers].sort();
    expect(sorted[0]).toBe('DXB-SI-2026-00001');
    expect(sorted[19]).toBe('DXB-SI-2026-00020');
  });

  it('leaves no gap when a transaction aborts', async () => {
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const num = await numberingService.allocateNextNumber(
          { companyId, branchId, branchCode: 'DXB', type: 'SI', fy: '2026' },
          session,
        );
        expect(num).toBe('DXB-SI-2026-00001');
        throw new Error('Simulated failure after numbering');
      });
    } catch {
      // expected abort
    } finally {
      await session.endSession();
    }

    const next = await numberingService.allocateWithRetry({
      companyId,
      branchId,
      branchCode: 'DXB',
      type: 'SI',
      fy: '2026',
    });
    expect(next).toBe('DXB-SI-2026-00001');
  });
});
