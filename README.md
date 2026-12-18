# Mini Accounting & Voucher System

Aurify Technology — 48-hour MERN Accounting & Voucher System assignment.

Double-entry accounting for a multi-branch company: sales/purchase invoices, receipts, payments,
journals, credit/debit notes — with atomic voucher numbering, balanced ledger posting in MongoDB
transactions, RBAC per branch, and financial reports.

## 5-Command Run

```bash
npm install          # installs root + workspaces (shared, server, web)
docker compose up -d # MongoDB 7 replica set rs0 on :27017 (required for transactions)
npm run seed         # company, branches, roles, users, accounts, taxes, FY
npm run dev          # API :4000 + Web :5173
npm test             # Vitest + Supertest + mongodb-memory-server
```

## Test Logins (password: `Password123!` for all)

| Email | DXB role | AUH role | Notes |
|---|---|---|---|
| `admin@aurify.test` | Admin | Admin | All permissions incl. role/period management |
| `accountant@aurify.test` | Accountant | **Viewer** | Different role per branch — tests branch-scoped RBAC |
| `clerk@aurify.test` | Clerk | Clerk | Voucher create/post/delete only |
| `viewer@aurify.test` | Viewer | Viewer | Read-only vouchers + reports |

## Stack

- **Server** (`/server`): Node 20, TypeScript strict, Express, Mongoose 8, Zod, decimal.js,
  jsonwebtoken (access + refresh), bcrypt, pino, helmet, express-rate-limit.
- **Web** (`/web`): React 18, Vite, TypeScript, TanStack Query, Zustand, Tailwind CSS 4,
  React Router 6. Responsive layout (mobile drawer nav).
- **Shared** (`/shared`): money math — integer minor units + Decimal.js half-up rounding.

## Architecture

`routes → middleware (tenant, authorize, validate) → controller → service → repository → model`.

- Only repositories touch Mongoose; every repository function takes `ctx { companyId, branchId, userId }`.
- `companyId`/`branchId` come from the JWT + `x-branch-id` header validated against memberships —
  never from request body/query.
- All business logic (numbering, ledger building, balance check, period lock) lives in services
  and pure domain functions under `server/src/domain/`.

## Voucher numbering flow

```
open form ──GET /api/vouchers/next-number?type=SI──▶ preview (reads counter seq+1, consumes nothing)
   │
   ▼ POST /api/vouchers { post: true }
   └─ one MongoDB transaction:
        1. findOneAndUpdate counter { company+branch+type+fy } $inc seq  (atomic)
        2. insert voucher (number = DXB-SI-2026-00001)
        3. insert ledger rows (Dr total / Cr net + VAT, balanced)
        4. append audit row (before/after)
   └─ any failure → whole transaction aborts → counter rolls back → no gaps
```

- Preview never consumes a number; the number is allocated only inside the save transaction.
- 20 parallel saves → 20 unique consecutive numbers (test: `numbering.test.ts`).
- Edit keeps the number and bumps `version`; cancel keeps the number and writes reversal rows
  (marked `isReversal`); only drafts can be deleted.
- Nothing on/before the financial-year `lockDate` can be posted or edited (`PERIOD_LOCKED`).

## Posting rules (ledger builders)

| Voucher | Debit | Credit |
|---|---|---|
| SI Sales Invoice | Customer (total) | Sales (net), VAT Output |
| PI Purchase Invoice | Purchases (net), VAT Input | Supplier (total) |
| RV Receipt | Cash/Bank (amount) | Customer (amount) |
| PV Payment | Supplier (amount) | Cash/Bank (amount) |
| JV Journal | user rows | user rows (must balance) |
| CN Credit Note | Sales Returns (net), VAT Output | Customer (total) |
| DN Debit Note | Supplier (total) | Purchase Returns (net), VAT Input |

Worked example (verified by tests): 10×125.50 @5% disc, 5% VAT → net 1,192.25 + VAT 59.61;
3×99.99 → net 299.97 + VAT 15.00. Invoice: net **1,492.22**, VAT **74.61**, total **1,566.83**.
Receipt of 1,000.00 → customer balance **566.83 Dr**.

## Money rules

- Stored as **integer minor units** (fils). Never float arithmetic — `decimal.js` half-up.
- Each line rounded half-up to 2 decimals, lines summed; residual goes to **Round Off (5999)**.
- UI shows thousand separators; raw values are sent as minor units.

## Reports

Server-side MongoDB aggregation (`report.repository.ts`):

- **Statement** — opening balance, rows, running balance, closing balance (filter by account/party/date)
- **Trial Balance** — Dr = Cr enforced; CSV export (`?format=csv`)
- **Day Book, P&L, Balance Sheet** — branch-scoped
- **All Branches** — Admin-only combined view (`report.all_branches`)

## Indexes (why)

| Collection | Index | Purpose |
|---|---|---|
| vouchers | `{branchId, number}` unique | number uniqueness per branch + lookup |
| vouchers | `{branchId, type, date}` / `{branchId, status, date}` | console filters & sorting |
| counters | `{companyId, branchId, type, fy}` unique | one counter per scope — atomic `$inc` |
| ledger | `{branchId, accountId, date}`, `{voucherId}`, `{branchId, date}` | statements, TB aggregation, voucher rows |
| audit | `{entityId, at}`, `{branchId, at}` | per-voucher history & audit report |
| accounts/roles/branches/FY | `{companyId, code/name/year}` unique | master uniqueness |
| membership | `{userId, branchId}` unique | one role per user per branch |

## API overview

`POST /api/auth/login|refresh|logout` · `GET/PATCH /api/branches` · `GET/POST/PATCH /api/accounts|parties|items|taxes` ·
`GET /api/roles`, `PATCH /api/roles/:id/permissions` · `GET /api/periods`, `PATCH /api/periods/:id/lock` ·
`GET /api/vouchers/next-number`, `GET/POST /api/vouchers`, `GET/PATCH/DELETE /api/vouchers/:id`,
`POST /api/vouchers/:id/cancel` · `GET /api/audit` · `GET /api/reports/{statement,trial-balance,day-book,pnl,balance-sheet,all-branches}`.

Postman collection: [`docs/postman-collection.json`](docs/postman-collection.json) (import, run **Login** first —
it stores `token`/`branchId` automatically).

## Tests (`server/tests`, Vitest + Supertest + mongodb-memory-server replica set)

- 20 parallel saves → unique consecutive numbers; aborted transaction → no gap
- Balanced ledger for every voucher; edit doesn't double rows; cancel reverses
- Branch A cannot read Branch B's vouchers; masters shared across branches
- Role permissions enforced on 3 routes incl. different role per branch
- Audit rows carry before/after and cannot be modified
- Worked-example totals and statement opening + rows = closing

## Environment

`.env` (never commit): `MONGODB_URI` (Atlas `mongodb+srv://.../mini_accounting` or local
`mongodb://localhost:27017/mini_accounting?replicaSet=rs0`), `JWT_ACCESS_SECRET`,
`JWT_REFRESH_SECRET`, `PORT`, `CORS_ORIGIN`, `LOG_LEVEL`. See `.env.example`.
Docker Compose alternative: `docker compose up -d` gives a local replica set.

## Deployment

- **Frontend**: Vercel/Netlify — build `/web`, set `VITE_API_URL` to the live API.
- **Backend**: Render/Railway/Koyeb — deploy `/server` (`server/Dockerfile`), set `MONGODB_URI`,
  JWT secrets, `CORS_ORIGIN`. Free tiers sleep when idle (~30 s cold start).
- **Database**: MongoDB Atlas M0 — allowlist IPs, dedicated DB user.
- Run `npm run seed` against the live `MONGODB_URI` once deployed.

## Missing / known gaps

- Multi-currency party rate math, maker–checker approval, receipt allocation across invoices (L3)
- Copy-as-draft, print/PDF, bulk post, party ageing, VAT report (L3)
- Audit report filters/export beyond the per-voucher history (L3)
