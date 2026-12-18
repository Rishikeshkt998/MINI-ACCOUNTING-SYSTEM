# Technical Specification (SPEC.md)

## 1. Accounting Concepts & Double-Entry Rules
Every transaction writes at least two ledger rows, and total debits always equal total credits.
- **Voucher**: The business document (invoice, receipt, etc.).
- **Ledger row**: One debit or credit line against one account, created when a voucher is posted.
- **Balance of an account**: `sum(debits) - sum(credits)`.

| Voucher | Debit | Credit |
| --- | --- | --- |
| Sales Invoice (SI) | Customer (total) | Sales (net), VAT Output |
| Purchase Invoice (PI) | Purchases (net), VAT Input | Supplier (total) |
| Receipt (RV) | Cash / Bank | Customer |
| Payment (PV) | Supplier | Cash / Bank |
| Journal (JV) | User rows | User rows (must balance) |
| Credit Note (CN), sales return | Sales Returns (net), VAT Output | Customer (total) |
| Debit Note (DN), purchase return | Supplier (total) | Purchase Returns (net), VAT Input |

### Money Maths
Round per line, half-up to 2 decimals, then sum:
- `lineAmount = qty * rate`
- `discount = lineAmount * discPct / 100`
- `net = lineAmount - discount`
- `vat = net * vatPct / 100`
- `total = net + vat`

Worked example:
- Item A: `10 * 125.50 = 1,255.00`, minus 5% (`62.75`) = `1,192.25`, VAT `59.6125` -> `59.61`, total `1,251.86`.
- Item B: `3 * 99.99 = 299.97`, VAT `14.9985` -> `15.00`, total `314.97`.
- Invoice: net `1,492.22`, VAT `74.61`, total `1,566.83`.
- After a `1,000.00` receipt, customer balance is `566.83 Dr`.

Store money as integer minor units (fils/cents) or use `decimal.js`. Never add raw floats. Any rounding difference goes to the `Round Off` account.

## 2. Backend Architecture
`routes -> middleware -> controllers -> services -> repositories -> models`
- Business logic lives ONLY in services and pure domain functions (`domain/money.ts`, `domain/builders/*`, `domain/validateBalance.ts`).
- Repositories are the only layer calling Mongoose, always scoped by `ctx { companyId, branchId, userId }`.
- Error format: `{ error: { code, message, fields } }` with HTTP 400, 401, 403, 404, 409, 422.

## 3. Hard Technical Requirements
- **Gap-free numbering**: Inside the save transaction, `findOneAndUpdate({ companyId, branchId, type, fy }, { $inc: { seq: 1 } }, { upsert: true, new: true, session })`. Preview reads `seq + 1` without consuming. Retry on `TransientTransactionError`.
- **Atomic posting**: `session.withTransaction()` wraps validate, totals, number, voucher insert, ledger rows insert, audit row insert, commit.
- **Edit posted voucher**: Load by number with `version`, check period lock date, delete old ledger rows, insert new ones, `$inc` version, store `before` and `after` in audit. Number never changes.
- **Cancel**: Needs a reason, inserts reversal ledger rows (swap debit/credit), `status = Cancelled`, number stays used. Blocked if a receipt is linked.
- **Delete**: Drafts only.
- **Branch isolation**: `req.ctx` built from JWT + `memberships` table. Never read `companyId` or `branchId` from `req.body`.
- **RBAC**: `authorize('<module>.<action>')` middleware checks DB-stored permissions (60s in-memory cache).
- **Idempotency**: `Idempotency-Key` header stored on voucher with unique index.

## 4. Roles & Default Permission Grid
Roles: `Admin`, `Accountant`, `Clerk`, `Viewer`. A user can hold different roles in different branches.

| Permission | Admin | Accountant | Clerk | Viewer |
| --- | --- | --- | --- | --- |
| `voucher.view` | Yes | Yes | Yes | Yes |
| `voucher.create` | Yes | Yes | Yes | No |
| `voucher.post` | Yes | Yes | Yes | No |
| `voucher.edit` | Yes | Yes | No | No |
| `voucher.cancel` | Yes | Yes | No | No |
| `voucher.delete` | Yes | Yes | Own drafts | No |
| `master.manage` | Yes | Yes | No | No |
| `report.view` | Yes | Yes | Limited (day book) | Yes |
| `audit.view` | Yes | Yes | No | No |
| `period.lock`, `user.manage`, `role.manage`, `branch.manage` | Yes | No | No | No |
| `report.all_branches` | Yes | No | No | No |
