# Implementation Plan (PLAN.md)

## 1. Modules
- **auth**: Login, refresh token rotation (httpOnly cookie), logout, current user & branch permissions.
- **company / branch**: Company setup, branch CRUD (`DXB`, `AUH`, etc.), active branch context.
- **user / role / permission**: Users, branch-scoped memberships, DB-stored role permissions, permission tick grid.
- **account**: Chart of accounts (Asset, Liability, Equity, Income, Expense), system accounts locked.
- **party**: Customers & suppliers, credit limit, linked ledger account.
- **item / tax**: Item master (price in minor units, VAT %), tax rates (5%, 0%).
- **period**: Financial years and period lock date.
- **numbering**: Atomic `$inc` counter per `{ companyId, branchId, type, fy }`, preview without consuming.
- **voucher**: SI, PI, RV, PV, JV, CN, DN — create/draft, post, edit, cancel, delete draft, list, view.
- **ledger**: Double-entry ledger rows, balance validation (`debit === credit`).
- **audit**: Append-only audit log with `before` and `after` snapshots.
- **report**: Account/party statement, trial balance, day book, P&L, balance sheet, all-branches view, CSV/Excel export.

## 2. MongoDB Collections & Indexes
| Collection | Key Fields | Indexes |
| --- | --- | --- |
| `companies` | `name`, `baseCurrency` | — |
| `branches` | `companyId`, `name`, `code`, `currency` | `{ companyId, code }` unique |
| `users` | `email`, `passwordHash`, `name`, `isActive` | `{ email }` unique |
| `roles` | `companyId`, `name`, `permissions[]` | `{ companyId, name }` unique |
| `memberships` | `userId`, `companyId`, `branchId`, `roleId` | `{ userId, branchId }` unique |
| `accounts` | `companyId`, `code`, `name`, `group`, `isSystem` | `{ companyId, code }` unique |
| `parties` | `companyId`, `type`, `name`, `creditLimit`, `accountId` | `{ companyId, name }` |
| `items` | `companyId`, `name`, `price`, `vatRate` | `{ companyId, name }` |
| `taxes` | `companyId`, `name`, `rate` | `{ companyId, name }` |
| `financialYears` | `companyId`, `year`, `start`, `end`, `lockDate` | `{ companyId, year }` unique |
| `counters` | `companyId`, `branchId`, `type`, `fy`, `seq` | `{ companyId, branchId, type, fy }` unique |
| `vouchers` | `companyId`, `branchId`, `number`, `type`, `date`, `partyId`, `lines[]`, `totals`, `status`, `version`, `idempotencyKey`, `createdBy` | `{ branchId, number }` unique; `{ branchId, type, date }`; `{ branchId, status, date }`; `{ branchId, idempotencyKey }` unique sparse |
| `ledgerEntries` | `companyId`, `branchId`, `voucherId`, `accountId`, `partyId`, `date`, `debit`, `credit`, `isReversal` | `{ branchId, accountId, date }`; `{ voucherId }`; `{ branchId, date }` |
| `auditLogs` | `companyId`, `branchId`, `who`, `at`, `action`, `entityType`, `entityId`, `ip`, `before`, `after` | `{ entityId, at }`; `{ branchId, at }` |

## 3. API List (Method, Path, Permission)
- `GET /health` — Public
- `POST /api/auth/login`, `POST /api/auth/refresh`, `POST /api/auth/logout`, `GET /api/auth/me` — Public / Authenticated
- `GET/POST/PATCH /api/branches` — `branch.manage` (GET allowed for authenticated user's branches)
- `GET/POST/PATCH /api/accounts` — `master.manage` (GET allowed for `voucher.view`)
- `GET/POST/PATCH /api/parties` — `master.manage`
- `GET/POST/PATCH /api/items`, `GET/POST/PATCH /api/taxes` — `master.manage`
- `GET/POST/PATCH /api/users`, `GET/POST/PATCH /api/roles` — `user.manage` / `role.manage`
- `GET/POST/PATCH /api/periods` — `period.lock`
- `GET /api/vouchers/next-number` — `voucher.create`
- `GET /api/vouchers` — `voucher.view`
- `GET /api/vouchers/:id` — `voucher.view`
- `POST /api/vouchers` — `voucher.create` / `voucher.post`
- `PATCH /api/vouchers/:id` — `voucher.edit`
- `POST /api/vouchers/:id/cancel` — `voucher.cancel`
- `DELETE /api/vouchers/:id` — `voucher.delete`
- `GET /api/reports/statement` — `report.view`
- `GET /api/reports/trial-balance` — `report.view`
- `GET /api/reports/day-book` — `report.view`
- `GET /api/reports/pnl` — `report.view`
- `GET /api/reports/balance-sheet` — `report.view`
- `GET /api/reports/all-branches` — `report.all_branches`
- `GET /api/audit` — `audit.view`

## 4. Order of Work
1. Phase 1: Monorepo scaffold (`/server`, `/web`, `/shared`), Docker Mongo replica set, ESLint/Prettier/Vitest.
2. Phase 2: Auth, tenant context, RBAC, seed script.
3. Phase 3: Masters (branches, accounts, parties, items, tax, period lock).
4. Phase 4: Money utilities & atomic numbering (test-first).
5. Phase 5: Vouchers (SI, PI, RV, PV, JV, CN, DN) & append-only audit log.
6. Phase 6: Reports & CSV/Excel export.
7. Phase 7-9: Frontend shell, voucher UI, reports UI.
8. Phase 10-11: Test hardening, Swagger/Postman, README, deployment.
