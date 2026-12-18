import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { clearPermissionCache } from '../src/middleware/authorize.js';
import { CompanyModel } from '../src/infrastructure/db/models/company.model.js';
import { BranchModel } from '../src/infrastructure/db/models/branch.model.js';
import { RoleModel } from '../src/infrastructure/db/models/role.model.js';
import { UserModel } from '../src/infrastructure/db/models/user.model.js';
import { MembershipModel } from '../src/infrastructure/db/models/membership.model.js';
import { AccountModel } from '../src/infrastructure/db/models/account.model.js';
import { PartyModel } from '../src/infrastructure/db/models/party.model.js';
import { FinancialYearModel } from '../src/infrastructure/db/models/financialYear.model.js';
import { DEFAULT_ROLE_PERMISSIONS } from '../src/scripts/seed.js';

let replSet: MongoMemoryReplSet;
let dxbId: string;
let auhId: string;
let token: string;
let customerId: string;
let cashId: string;

describe('Vouchers & Audit', () => {
  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    await mongoose.connect(replSet.getUri());
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await replSet.stop();
  });

  beforeEach(async () => {
    clearPermissionCache();
    await mongoose.connection.dropDatabase();

    const company = await CompanyModel.create({ name: 'Test Co', baseCurrency: 'AED' });
    const dxb = await BranchModel.create({ companyId: company._id, name: 'Dubai', code: 'DXB' });
    const auh = await BranchModel.create({ companyId: company._id, name: 'Abu Dhabi', code: 'AUH' });
    dxbId = dxb.id;
    auhId = auh.id;

    await FinancialYearModel.create({
      companyId: company._id,
      year: '2026',
      start: new Date('2026-01-01'),
      end: new Date('2026-12-31'),
    });

    const sysAccs = [
      { code: '1001', name: 'Cash', group: 'Asset' },
      { code: '1100', name: 'AR', group: 'Asset' },
      { code: '1200', name: 'VAT Input', group: 'Asset' },
      { code: '2001', name: 'AP', group: 'Liability' },
      { code: '2100', name: 'VAT Output', group: 'Liability' },
      { code: '4001', name: 'Sales', group: 'Income' },
      { code: '4002', name: 'Sales Returns', group: 'Income' },
      { code: '5001', name: 'Purchases', group: 'Expense' },
      { code: '5002', name: 'Purchase Returns', group: 'Expense' },
    ];
    const accMap: Record<string, mongoose.Types.ObjectId> = {};
    for (const a of sysAccs) {
      const created = await AccountModel.create({ companyId: company._id, ...a, isSystem: true });
      accMap[a.code] = created._id as mongoose.Types.ObjectId;
    }
    cashId = accMap['1001'].toString();

    const cust = await PartyModel.create({
      companyId: company._id,
      type: 'Customer',
      name: 'Acme Customer',
      accountId: accMap['1100'],
    });
    customerId = cust.id;

    const adminRole = await RoleModel.create({
      companyId: company._id,
      name: 'Admin',
      permissions: DEFAULT_ROLE_PERMISSIONS.Admin,
    });
    const passwordHash = await bcrypt.hash('Secret123!', 10);
    const admin = await UserModel.create({ email: 'admin@test.com', name: 'Admin', passwordHash });
    await MembershipModel.create({ userId: admin._id, companyId: company._id, branchId: dxb._id, roleId: adminRole._id });
    await MembershipModel.create({ userId: admin._id, companyId: company._id, branchId: auh._id, roleId: adminRole._id });

    const app = createApp();
    const loginRes = await request(app).post('/api/auth/login').send({ email: 'admin@test.com', password: 'Secret123!' });
    token = loginRes.body.accessToken as string;
  });

  it('posts SI with balanced ledger, edits without doubling rows, cancels with reversal, and isolates branches', async () => {
    const app = createApp();

    // 1. Post SI
    const createRes = await request(app)
      .post('/api/vouchers')
      .set('Authorization', `Bearer ${token}`)
      .set('x-branch-id', dxbId)
      .send({
        type: 'SI',
        date: '2026-02-01T10:00:00.000Z',
        partyId: customerId,
        lines: [
          { qty: 10, rateMinor: 12550, discPct: 5, vatPct: 5 },
          { qty: 3, rateMinor: 9999, discPct: 0, vatPct: 5 },
        ],
        post: true,
      });

    expect(createRes.status).toBe(201);
    const voucherId = createRes.body.voucher._id as string;
    expect(createRes.body.voucher.number).toBe('DXB-SI-2026-00001');
    expect(createRes.body.voucher.totals.totalMinor).toBe(156683);

    const sumDr = createRes.body.ledgerEntries.reduce((s: number, r: { debit: number }) => s + r.debit, 0);
    const sumCr = createRes.body.ledgerEntries.reduce((s: number, r: { credit: number }) => s + r.credit, 0);
    expect(sumDr).toBe(156683);
    expect(sumCr).toBe(156683);

    // 2. Branch B (AUH) cannot read Branch A (DXB) voucher
    const crossBranchRes = await request(app)
      .get(`/api/vouchers/${voucherId}`)
      .set('Authorization', `Bearer ${token}`)
      .set('x-branch-id', auhId);
    expect(crossBranchRes.status).toBe(404);

    // 3. Edit replaces ledger rows (does not double) and increments version
    const editRes = await request(app)
      .patch(`/api/vouchers/${voucherId}`)
      .set('Authorization', `Bearer ${token}`)
      .set('x-branch-id', dxbId)
      .send({
        version: 1,
        date: '2026-02-01T10:00:00.000Z',
        partyId: customerId,
        lines: [{ qty: 1, rateMinor: 10000, discPct: 0, vatPct: 5 }],
      });
    expect(editRes.status).toBe(200);
    expect(editRes.body.voucher.version).toBe(2);
    expect(editRes.body.voucher.number).toBe('DXB-SI-2026-00001');
    expect(editRes.body.ledgerEntries).toHaveLength(3);
    expect(editRes.body.auditLogs[0].before).toBeTruthy();
    expect(editRes.body.auditLogs[0].after).toBeTruthy();

    // 4. Cancel reverses ledger rows
    const cancelRes = await request(app)
      .post(`/api/vouchers/${voucherId}/cancel`)
      .set('Authorization', `Bearer ${token}`)
      .set('x-branch-id', dxbId)
      .send({ reason: 'Customer cancelled order' });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.voucher.status).toBe('Cancelled');
    expect(cancelRes.body.ledgerEntries).toHaveLength(6); // 3 original + 3 reversal

    // 5. Post RV (receipt)
    const rvRes = await request(app)
      .post('/api/vouchers')
      .set('Authorization', `Bearer ${token}`)
      .set('x-branch-id', dxbId)
      .send({
        type: 'RV',
        date: '2026-02-02T10:00:00.000Z',
        partyId: customerId,
        cashBankAccountId: cashId,
        amountMinor: 100000,
        post: true,
      });
    expect(rvRes.status).toBe(201);
    expect(rvRes.body.voucher.number).toBe('DXB-RV-2026-00001');
  });
});
