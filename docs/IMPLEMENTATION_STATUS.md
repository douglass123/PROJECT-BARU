# Implementation Status

Updated: 2026-12-29

## Phase 2 — Requirements and architecture
- [x] Product requirements, architecture, financial invariants, AI safety and design tokens

## Phase 3 — Greenfield foundation and finance core
- [x] React + TypeScript + Vite app and responsive editorial-brutalist UI
- [x] Supabase browser client uses publishable key only
- [x] BigInt money parsing/formatting and unit tests
- [x] Supabase Free development project in Singapore
- [x] Seven-table PostgreSQL schema with RLS enabled on all seven tables
- [x] Email/password signup, login, logout, reset-email request and password update from recovery session
- [x] Wallet creation with zero opening balance
- [x] Income, expense and same-currency transfer through atomic RPC
- [x] Idempotency key + request fingerprint validation
- [x] Wallet ownership, active-state, currency and category validation
- [x] Direct INSERT/UPDATE/DELETE/TRUNCATE privileges revoked from client roles on transaction and ledger tables
- [x] Authenticated clients retain SELECT access; RPC is the sole supported journal write path

## Verified database state
- Project: `uang-kas-dev` (`ypcrjsalrmffsgeandye`), Singapore.
- RLS is enabled on profiles, wallets, categories, financial_transactions, ledger_entries, budgets and savings_goals.
- `post_financial_transaction` runs with SECURITY DEFINER and empty search_path; it derives identity from auth.uid(), validates ownership and currency, locks wallets, and writes journal rows atomically.
- EXECUTE on the RPC is revoked from PUBLIC and anon and granted to authenticated only.
- Authenticated SQL table privileges verified: SELECT=true, INSERT=false, UPDATE=false, DELETE=false for both journal tables.
- Security advisor reports one warning because the intentional RPC is an authenticated SECURITY DEFINER function. This is documented as a narrow privileged endpoint; do not treat the project as zero-warning.
- Performance advisor reports unused-index informational notices on the new database.

## Frontend status
- Authenticated workspace supports wallet creation, posting income/expense/transfer, currency-separated balances and latest-eight transaction history.
- Balances are derived from opening balance + signed ledger entries.
- Recovery links and signup confirmation require correct allowed redirect URLs and email provider settings in Supabase Dashboard.
- Mixed-currency income/expense cards show record counts; they do not perform FX conversion.
- Category management: seeded system categories, personal category create/edit/delete and transaction category assignment.
- Budget management: create/read/edit/delete, period and category scopes, spending rollup and over-budget state.
- Savings goals: create/read/edit/delete targets. Actual contribution progress is intentionally not shown until goal funding is linked to ledger-backed wallets.
- Cashflow report: selectable date range, per-currency income/expense/net totals; transfers are excluded and currencies are never mixed or FX-converted.

## Phase 4 — Financial management
- [x] Seed 15 shared system categories (6 income, 9 expense).
- [x] Add unique category-name indexes per category kind and ownership scope.
- [x] Enforce budget category ownership and expense-kind validation.
- [x] Add `budget_spending_summary` as a `security_invoker` view; authenticated SELECT only, anon denied.
- [x] Revoke client execution on the budget trigger helper.
- [x] Add category, budget and savings-goal create/read/update/delete workflows.
- [x] Add transaction category selection, date filters and IDR/JPY/USD cashflow reporting through an RLS-safe daily aggregate view (not capped by the 1,000-row transaction history query).
- [x] Align budget rollups to Asia/Jakarta (WIB) dates.
- [x] Add unit tests and live schema/privilege assertions (`phase4_schema_assertions: PASS`).

## Phase 5 — Quality and security (in progress)
- [x] Verify category seed count, RLS flags, security-invoker options and grants for budget and cashflow views, trigger attachment and trigger-helper grants.
- [x] Verify transaction and ledger direct client write privileges remain revoked.
- [x] Two-user isolation test for private categories, budgets and the security-invoker budget view; cross-owner budget insert rejected (`phase5_two_user_budget_rls: PASS`).
- [x] Authenticated RPC integration test: idempotent replay, payload mismatch rejection, transfer conservation, wallet balance reconciliation, cross-owner wallet rejection, currency mismatch rejection and direct ledger insert denial.
- [x] Verify cashflow and budget rollups against posted income, expense and transfer entries (`phase5_financial_rpc_integration: PASS`).
- [ ] Concurrent-write and simultaneous idempotency tests using two real concurrent sessions.
- [ ] Extend two-user RLS tests to every user-owned table and every CRUD operation.
- [ ] Browser E2E tests, dependency audit and hosted Auth redirect verification.

## Configuration
Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in local `.env.local`. Never commit `.env.local`, service-role keys or provider secrets.

## Remaining gates
- Concurrent-write/idempotency race tests and broader RLS tests for profiles, wallets, goals and all CRUD paths.
- Verify email confirmation and password recovery end-to-end in the hosted Auth configuration.
- Browser E2E tests, dependency audit and production deployment workflow.
- Receipt OCR, family sharing and AI forecasting only after finance-core tests pass.

## CI and deployment
- CI run 51 for the cashflow aggregate integration passed unit tests and production build. SQL integration scripts were also executed against the development database and returned PASS.
- No hosting provider/domain is configured.
- No Android SDK/native packaging environment has been verified.
