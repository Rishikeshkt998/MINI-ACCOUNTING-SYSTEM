import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import express from 'express';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { tenant } from '../src/middleware/tenant.js';
import { authorize, clearPermissionCache } from '../src/middleware/authorize.js';
import { errorHandler } from '../src/middleware/errorHandler.js';
import { CompanyModel } from '../src/infrastructure/db/models/company.model.js';
import { BranchModel } from '../src/infrastructure/db/models/branch.model.js';
import { RoleModel } from '../src/infrastructure/db/models/role.model.js';
import { UserModel } from '../src/infrastructure/db/models/user.model.js';
import { MembershipModel } from '../src/infrastructure/db/models/membership.model.js';
import { DEFAULT_ROLE_PERMISSIONS } from '../src/scripts/seed.js';

let replSet: MongoMemoryReplSet;
let dxbId: string;
let auhId: string;
let otherBranchId: string;

function buildTestApp() {
  const app = createApp();
  const router = express.Router();
  router.get('/vouchers', tenant, authorize('voucher.view'), (_req, res) => res.json({ ok: true }));
  router.post('/vouchers', tenant, authorize('voucher.create'), (_req, res) => res.json({ ok: true }));
  router.post('/period-lock', tenant, authorize('period.lock'), (_req, res) => res.json({ ok: true }));
  app.use('/api/test-rbac', router);
  app.use(errorHandler);
  return app;
}

describe('Auth, Tenant & RBAC', () => {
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
    const other = await BranchModel.create({ companyId: company._id, name: 'Sharjah', code: 'SHJ' });
    dxbId = dxb.id;
    auhId = auh.id;
    otherBranchId = other.id;

    const roles: Record<string, mongoose.Types.ObjectId> = {};
    for (const [name, permissions] of Object.entries(DEFAULT_ROLE_PERMISSIONS)) {
      const r = await RoleModel.create({ companyId: company._id, name, permissions });
      roles[name] = r._id as mongoose.Types.ObjectId;
    }

    const passwordHash = await bcrypt.hash('Secret123!', 10);
    const accountant = await UserModel.create({ email: 'acc@test.com', name: 'Acc', passwordHash });
    await MembershipModel.create({ userId: accountant._id, companyId: company._id, branchId: dxb._id, roleId: roles.Accountant });
    await MembershipModel.create({ userId: accountant._id, companyId: company._id, branchId: auh._id, roleId: roles.Viewer });

    const viewer = await UserModel.create({ email: 'view@test.com', name: 'View', passwordHash });
    await MembershipModel.create({ userId: viewer._id, companyId: company._id, branchId: dxb._id, roleId: roles.Viewer });
  });

  it('enforces role permissions across 3 routes and different roles in two branches', async () => {
    const app = buildTestApp();
    const loginRes = await request(app).post('/api/auth/login').send({ email: 'acc@test.com', password: 'Secret123!' });
    expect(loginRes.status).toBe(200);
    const token = loginRes.body.accessToken as string;

    // In DXB (Accountant): can view & create, cannot lock period
    expect((await request(app).get('/api/test-rbac/vouchers').set('Authorization', `Bearer ${token}`).set('x-branch-id', dxbId)).status).toBe(200);
    expect((await request(app).post('/api/test-rbac/vouchers').set('Authorization', `Bearer ${token}`).set('x-branch-id', dxbId)).status).toBe(200);
    expect((await request(app).post('/api/test-rbac/period-lock').set('Authorization', `Bearer ${token}`).set('x-branch-id', dxbId)).status).toBe(403);

    // In AUH (Viewer): can view, cannot create
    expect((await request(app).get('/api/test-rbac/vouchers').set('Authorization', `Bearer ${token}`).set('x-branch-id', auhId)).status).toBe(200);
    expect((await request(app).post('/api/test-rbac/vouchers').set('Authorization', `Bearer ${token}`).set('x-branch-id', auhId)).status).toBe(403);
  });

  it('returns 403 when accessing a branch without membership', async () => {
    const app = buildTestApp();
    const loginRes = await request(app).post('/api/auth/login').send({ email: 'view@test.com', password: 'Secret123!' });
    const token = loginRes.body.accessToken as string;

    const res = await request(app)
      .get('/api/test-rbac/vouchers')
      .set('Authorization', `Bearer ${token}`)
      .set('x-branch-id', otherBranchId);

    expect(res.status).toBe(403);
  });
});
