# Aurify Technology — Mini Accounting & Voucher System Assignment

## Overview
Build a **Mini Accounting & Voucher System** in 48 hours: a web app where a company with several branches records sales, purchases, receipts, payments, journals, credit notes, and debit notes. Every transaction posts balanced double-entry rows to a ledger, with financial reports on top.

## Evaluation Areas
1. **AI workflow**: `PLAN.md` before code, `PROMPTS.md`, rules file (`AGENTS.md` / `GEMINI.md`), `AI-REVIEW.md` with 5+ AI mistakes caught, tests written first.
2. **Masters and roles**: Company, branches, chart of accounts, parties, items, tax; roles Admin / Accountant / Clerk / Viewer with DB-stored permissions. Company and branch come from the server (JWT/session), never the request body.
3. **Numbering**: Server-issued numbers like `DXB-SI-2026-00001`, one counter per company + branch + type + financial year. 20 parallel saves give 20 unique numbers, no gaps.
4. **Transactions**: Sales (SI), Purchase (PI), Receipt (RV), Payment (PV), Journal (JV), Credit Note (CN), Debit Note (DN); debit = credit or nothing saves. Money maths in integer cents/fils, exact worked example (`1,566.83`).
5. **Voucher console**: List, filter, paginate, view, edit, cancel, delete (drafts only). Edit replaces ledger rows in one DB transaction; cancel reverses and keeps the number.
6. **Audit trail**: Who, when, branch, action, IP, before and after. Append-only: no API can edit or delete it.
7. **Reports**: Statement, trial balance, day book, P&L, balance sheet, all-branches view. Totals via MongoDB aggregation on the server.
8. **Frontend**: Login, branch switcher, permission-based menu, editable line grid, keyboard shortcuts, field errors, no double save, number formatting.
9. **Delivery**: Live URLs for 14+ days, 15-20 min unlisted YouTube video, README, Postman collection, 8 required tests.

## 8 Required Tests
1. 20 parallel saves via `Promise.all` give 20 unique, consecutive numbers.
2. Property test: every voucher has `debit = credit`; trial balance balances.
3. Worked example returns net `1,492.22`, VAT `74.61`, total `1,566.83`; customer `566.83 Dr` after `1,000.00` receipt.
4. Edit does not double ledger rows; cancel reverses them.
5. Branch A cannot read Branch B vouchers; masters are shared.
6. Each role on 3 routes, including one user with different roles in two branches.
7. Audit row has before and after; no route can update or delete it.
8. Statement: `opening + rows = closing`.
