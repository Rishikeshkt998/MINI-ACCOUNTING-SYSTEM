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
import { FinancialYearModel } from '../src/infrastructure/db/models/financialYear.model.js';
import { DEFAULT_ROLE_PERMISSIONS } from '../src/scripts/seed.js';

let replSet: MongoMemoryReplSet;
let dxbId: string;
let fyId: string;

describe('Masters CRUD, Pagination, Search & Admin Lock', () => {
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

    const fy = await FinancialYearModel.create({
      companyId: company._id,
      year: '2026',
      start: new Date('2026-01-01'),
      end: new Date('2026-12-31'),
    });
    fyId = fy.id;

    const adminRole = await RoleModel.create({
      companyId: company._id,
      name: 'Admin',
      permissions: DEFAULT_ROLE_PERMISSIONS.Admin,
    });
    const clerkRole = await RoleModel.create({
      companyId: company._id,
      name: 'Clerk',
      permissions: DEFAULT_ROLE_PERMISSIONS.Clerk,
    });

    const passwordHash = await bcrypt.hash('Secret123!', 10);
    const admin = await UserModel.create({ email: 'admin@test.com', name: 'Admin', passwordHash });
    await MembershipModel.create({ userId: admin._id, companyId: company._id, branchId: dxb._id, roleId: adminRole._id });

    const clerk = await UserModel.create({ email: 'clerk@test.com', name: 'Clerk', passwordHash });
    await MembershipModel.create({ userId: clerk._id, companyId: company._id, branchId: dxb._id, roleId: clerkRole._id });
  });

  it('allows Admin to create/search accounts & items, and lock period; blocks Clerk', async () => {
    const app = createApp();
    const adminLogin = await request(app).post('/api/auth/login').send({ email: 'admin@test.com', password: 'Secret123!' });
    const adminToken = adminLogin.body.accessToken as string;

    const clerkLogin = await request(app).post('/api/auth/login').send({ email: 'clerk@test.com', password: 'Secret123!' });
    const clerkToken = clerkLogin.body.accessToken as string;

    // Admin creates account & item
    const accRes = await request(app)
      .post('/api/accounts')
      .set('Authorization', `Bearer ${adminToken}`)
      .set('x-branch-id', dxbId)
      .send({ code: '4001', name: 'Sales', group: 'Income' });
    expect(accRes.status).toBe(201);

    const itemRes = await request(app)
      .post('/api/items')
      .set('Authorization', `Bearer ${adminToken}`)
      .set('x-branch-id', dxbId)
      .send({ name: 'Widget A', price: 12550, vatRate: 5 });
    expect(itemRes.status).toBe(201);

    // Search items
    const searchRes = await request(app)
      .get('/api/items?search=Widget')
      .set('Authorization', `Bearer ${clerkToken}`)
      .set('x-branch-id', dxbId);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.items).toHaveLength(1);

    // Clerk cannot lock period (403)
    const clerkLock = await request(app)
      .patch(`/api/periods/${fyId}/lock`)
      .set('Authorization', `Bearer ${clerkToken}`)
      .set('x-branch-id', dxbId)
      .send({ lockDate: '2026-01-31T00:00:00.000Z' });
    expect(clerkLock.status).toBe(403);

    // Admin can lock period (200)
    const adminLock = await request(app)
      .patch(`/api/periods/${fyId}/lock`)
      .set('Authorization', `Bearer ${adminToken}`)
      .set('x-branch-id', dxbId)
      .send({ lockDate: '2026-01-31T00:00:00.000Z' });
    expect(adminLock.status).toBe(200);
    expect(adminLock.body.financialYear.lockDate).toBeTruthy();
  });
});
