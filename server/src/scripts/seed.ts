import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { CompanyModel } from '../infrastructure/db/models/company.model.js';
import { BranchModel } from '../infrastructure/db/models/branch.model.js';
import { RoleModel } from '../infrastructure/db/models/role.model.js';
import { UserModel } from '../infrastructure/db/models/user.model.js';
import { MembershipModel } from '../infrastructure/db/models/membership.model.js';
import { AccountModel, type AccountGroup } from '../infrastructure/db/models/account.model.js';
import { TaxModel } from '../infrastructure/db/models/tax.model.js';
import { FinancialYearModel } from '../infrastructure/db/models/financialYear.model.js';

export const DEFAULT_ROLE_PERMISSIONS: Record<string, string[]> = {
  Admin: [
    'voucher.view',
    'voucher.create',
    'voucher.post',
    'voucher.edit',
    'voucher.cancel',
    'voucher.delete',
    'master.manage',
    'report.view',
    'report.all_branches',
    'audit.view',
    'period.lock',
    'user.manage',
    'role.manage',
    'branch.manage',
  ],
  Accountant: [
    'voucher.view',
    'voucher.create',
    'voucher.post',
    'voucher.edit',
    'voucher.cancel',
    'voucher.delete',
    'master.manage',
    'report.view',
    'audit.view',
  ],
  Clerk: ['voucher.view', 'voucher.create', 'voucher.post', 'voucher.delete'],
  Viewer: ['voucher.view', 'report.view'],
};

async function seed() {
  await mongoose.connect(env.MONGODB_URI);
  logger.info('Connected to MongoDB for seeding');

  const company = await CompanyModel.findOneAndUpdate(
    { name: 'Aurify Trading LLC' },
    { name: 'Aurify Trading LLC', baseCurrency: 'AED' },
    { upsert: true, new: true },
  );

  const dxb = await BranchModel.findOneAndUpdate(
    { companyId: company._id, code: 'DXB' },
    { companyId: company._id, name: 'Dubai', code: 'DXB', currency: 'AED', isActive: true },
    { upsert: true, new: true },
  );

  const auh = await BranchModel.findOneAndUpdate(
    { companyId: company._id, code: 'AUH' },
    { companyId: company._id, name: 'Abu Dhabi', code: 'AUH', currency: 'AED', isActive: true },
    { upsert: true, new: true },
  );

  const roles: Record<string, mongoose.Types.ObjectId> = {};
  for (const [name, permissions] of Object.entries(DEFAULT_ROLE_PERMISSIONS)) {
    const role = await RoleModel.findOneAndUpdate(
      { companyId: company._id, name },
      { companyId: company._id, name, permissions },
      { upsert: true, new: true },
    );
    roles[name] = role._id as mongoose.Types.ObjectId;
  }

  const passwordHash = await bcrypt.hash('Password123!', 10);
  const testUsers = [
    { email: 'admin@aurify.test', name: 'Admin User', role: 'Admin' },
    { email: 'accountant@aurify.test', name: 'Accountant User', role: 'Accountant' },
    { email: 'clerk@aurify.test', name: 'Clerk User', role: 'Clerk' },
    { email: 'viewer@aurify.test', name: 'Viewer User', role: 'Viewer' },
  ];

  for (const u of testUsers) {
    const user = await UserModel.findOneAndUpdate(
      { email: u.email },
      { email: u.email, name: u.name, passwordHash, isActive: true },
      { upsert: true, new: true },
    );

    await MembershipModel.findOneAndUpdate(
      { userId: user._id, branchId: dxb._id },
      { userId: user._id, companyId: company._id, branchId: dxb._id, roleId: roles[u.role] },
      { upsert: true, new: true },
    );

    // Accountant in DXB is Viewer in AUH (tests different roles in two branches)
    const auhRole = u.role === 'Accountant' ? 'Viewer' : u.role;
    await MembershipModel.findOneAndUpdate(
      { userId: user._id, branchId: auh._id },
      { userId: user._id, companyId: company._id, branchId: auh._id, roleId: roles[auhRole] },
      { upsert: true, new: true },
    );
  }

  logger.info('Seed completed: Company, 2 branches (DXB, AUH), 4 roles, 4 test users');

  const systemAccounts: Array<{ code: string; name: string; group: AccountGroup }> = [
    { code: '1001', name: 'Cash', group: 'Asset' },
    { code: '1002', name: 'Bank', group: 'Asset' },
    { code: '1100', name: 'Accounts Receivable', group: 'Asset' },
    { code: '1200', name: 'VAT Input', group: 'Asset' },
    { code: '2001', name: 'Accounts Payable', group: 'Liability' },
    { code: '2100', name: 'VAT Output', group: 'Liability' },
    { code: '3001', name: 'Owner Capital', group: 'Equity' },
    { code: '4001', name: 'Sales', group: 'Income' },
    { code: '4002', name: 'Sales Returns', group: 'Income' },
    { code: '5001', name: 'Purchases', group: 'Expense' },
    { code: '5002', name: 'Purchase Returns', group: 'Expense' },
    { code: '5100', name: 'Operating Expenses', group: 'Expense' },
    { code: '5101', name: 'Discount Allowed', group: 'Expense' },
    { code: '5999', name: 'Round Off', group: 'Expense' },
  ];

  for (const acc of systemAccounts) {
    await AccountModel.findOneAndUpdate(
      { companyId: company._id, code: acc.code },
      { companyId: company._id, ...acc, isSystem: true },
      { upsert: true, new: true },
    );
  }

  await TaxModel.findOneAndUpdate(
    { companyId: company._id, name: 'VAT 5%' },
    { companyId: company._id, name: 'VAT 5%', rate: 5 },
    { upsert: true, new: true },
  );
  await TaxModel.findOneAndUpdate(
    { companyId: company._id, name: 'Zero Rated 0%' },
    { companyId: company._id, name: 'Zero Rated 0%', rate: 0 },
    { upsert: true, new: true },
  );

  await FinancialYearModel.findOneAndUpdate(
    { companyId: company._id, year: '2026' },
    {
      companyId: company._id,
      year: '2026',
      start: new Date('2026-01-01T00:00:00.000Z'),
      end: new Date('2026-12-31T23:59:59.999Z'),
      lockDate: null,
    },
    { upsert: true, new: true },
  );

  logger.info('Seeded 14 system accounts, taxes (5%, 0%), and FY 2026');
  await mongoose.disconnect();
}

if (process.argv[1]?.includes('seed')) {
  seed().catch((err) => {
    logger.error({ err }, 'Seed failed');
    process.exit(1);
  });
}
