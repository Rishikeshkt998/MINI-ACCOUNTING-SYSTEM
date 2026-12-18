# Project: Mini Accounting & Voucher System (Aurify assignment)

Read `docs/ASSIGNMENT.md` and `docs/SPEC.md` before every task.

## Stack
Node 20, TypeScript strict, Express, Mongoose 8, MongoDB replica set, Zod, decimal.js,
jsonwebtoken, bcrypt, pino, helmet, express-rate-limit. Tests: Vitest, Supertest,
mongodb-memory-server (replica set). Web: React 18, Vite, TypeScript, TanStack Query,
React Hook Form + Zod, Tailwind + shadcn/ui, TanStack Table, react-number-format, React Router.
Monorepo: `/server` and `/web`, shared money code in `/shared`.

## Architecture (never break)
`routes -> middleware -> controller -> service -> repository -> model`.
Controllers are thin. ALL business logic lives in services and pure domain functions.
Only repositories call Mongoose. Every repository function takes `ctx { companyId, branchId, userId }`.
Feature folders: `server/src/modules/<feature>/`.

## Money rules
Store money as integer minor units. Never use JS float arithmetic on money.
Round each line half-up to 2 decimals, then sum rounded lines; difference goes to Round Off account.
Worked example MUST hold: net 1492.22, VAT 74.61, total 1566.83.

## Tenant and security rules
`companyId` and `branchId` come from the authenticated context, NEVER from `req.body` or `query`.
Every route has `authorize('<module>.<action>')`. UI hides buttons too, but server is authority.
Validate every input with Zod. Errors use `{ error: { code, message, fields } }` with correct status.
No secrets in git. Use `.env` and validate env with Zod.

## Voucher rules
Number format `{BRANCHCODE}-{TYPE}-{FY}-{00000}`. Server-issued only, inside the save transaction,
via atomic `$inc` on a counter keyed by company+branch+type+financial year. Preview never consumes.
Posting = one MongoDB transaction: voucher + ledger rows + audit row. Debit must equal credit.
Edit keeps number, version +1, replaces ledger rows. Cancel reverses, keeps number, needs reason.
Delete only drafts. Nothing before the period lock date can be posted or edited.
Audit logs are append-only; no update or delete route or repository function may exist.

## Workflow
Write the failing test FIRST, then the code. Run lint, typecheck and tests before finishing.
Small commits with Conventional Commit messages. Update README as you go.
After each task, list assumptions and anything you were unsure about.

## Never do
- No logic in controllers or routes. No Mongoose calls outside repositories.
- No float money, no client-supplied numbers, `branchId` or `companyId` from the request.
- No `console.log` (use pino). No `any` types. No skipping tests or deleting failing tests.
- No committing `.env` or secrets. No new dependency without stating why.
