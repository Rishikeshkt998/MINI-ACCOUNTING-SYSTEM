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
let token: string;
let customerId: string;
let cashId: string;

describe('Reports — Trial Balance & Statement', () => {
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
    dxbId = dxb.id;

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

    const app = createApp();
    const loginRes = await request(app).post('/api/auth/login').send({ email: 'admin@test.com', password: 'Secret123!' });
    token = loginRes.body.accessToken as string;
  });

  it('computes balanced trial balance and 566.83 Dr customer balance after 1000.00 receipt', async () => {
    const app = createApp();

    // Post worked-example SI (1566.83)
    await request(app)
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

    // Post RV (1000.00)
    await request(app)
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

    // Trial balance
    const tbRes = await request(app)
      .get('/api/reports/trial-balance')
      .set('Authorization', `Bearer ${token}`)
      .set('x-branch-id', dxbId);
    expect(tbRes.status).toBe(200);
    expect(tbRes.body.balanced).toBe(true);
    expect(tbRes.body.totalDebit).toBe(tbRes.body.totalCredit);

    // Statement
    const stmtRes = await request(app)
      .get(`/api/reports/statement?partyId=${customerId}`)
      .set('Authorization', `Bearer ${token}`)
      .set('x-branch-id', dxbId);
    expect(stmtRes.status).toBe(200);
    expect(stmtRes.body.openingBalance).toBe(0);
    expect(stmtRes.body.closingBalance).toBe(56683); // 566.83 Dr
  });
});
