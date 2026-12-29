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
- [x] Direct journal mutations revoked from client roles

## Verified database state
- Project: uang-kas-dev (ypcrjsalrmffsgeandye), Singapore, Free plan.
- RLS enabled on all nine public tables: profiles, wallets, categories, financial_transactions, ledger_entries, budgets, savings_goals, savings_goal_allocation_entries and receipt_documents.
- anon has no table privileges on the private UANG KAS user-data tables.
- authenticated receives least-privilege table grants; posted transaction and ledger tables are SELECT-only.
- The privileged posting and reversal functions live in the non-exposed private schema. Public RPC functions are SECURITY INVOKER façades.
- Supabase Security Advisor returned zero lints after the private-schema RPC migration.
- Performance Advisor has informational unused-index notices; these are not security failures. Foreign-key coverage for savings allocations and receipt transaction links has been added.
- Receipt Storage bucket is private, restricted to 5 MB and an image/PDF MIME allowlist.

## Frontend status
- Authenticated workspace supports wallet creation, income/expense/transfer posting, currency-separated balances and transaction history.
- Balances derive from opening balance + signed ledger entries.
- Recovery links and signup confirmation still require correct allowed redirect URLs and email provider settings in Supabase Dashboard.
- Category CRUD, transaction category selection, budget CRUD and per-currency cashflow reporting are implemented.
- Savings goals support virtual-envelope contributions and releases. Progress is backed by append-only allocation entries.
- Transaction history supports immutable reversal with a reason. Original journal rows remain intact.
- CSV export fetches all pages for the selected date range and filters; CSV escaping and spreadsheet formula-injection mitigation are tested.
- Receipt inbox supports camera/file upload to private Storage and metadata listing/deletion. OCR extraction and transaction posting from receipts are not implemented.
- PWA manifest, app icon, production service worker and app-shell caching are implemented. Auth/API/Storage/Functions paths are excluded from caching. Offline financial editing is not enabled.

## Phase 4 — Financial management
- [x] Seed 15 shared system categories (6 income, 9 expense).
- [x] Add unique category-name indexes per category kind and ownership scope.
- [x] Enforce budget category ownership and expense-kind validation.
- [x] Add security-invoker budget and cashflow views; authenticated SELECT only, anon denied.
- [x] Add category, budget and savings-goal CRUD workflows.
- [x] Add transaction category selection, date filters and IDR/JPY/USD cashflow reporting.
- [x] Align budget rollups to Asia/Jakarta (WIB) dates.
- [x] Add unit tests and live schema/privilege assertions.

## Phase 5 — Reliability and security
- [x] Revoke anon privileges and explicitly grant only required authenticated table operations.
- [x] Move privileged posting function to private schema; public RPC is invoker façade.
- [x] Two-user RLS tests for profiles, wallets, categories, budgets and goals; cross-owner insert/update/delete attempts rejected.
- [x] Journal RPC integration: idempotency replay/mismatch, transfer conservation, balance reconciliation, cross-owner wallet and currency rejection, direct ledger insert denial.
- [x] Security Advisor: zero lints.
- [ ] Concurrent posting and simultaneous idempotency race tests using two real sessions.
- [ ] Browser E2E and hosted Auth redirect/email verification.

## Phase 6 — Financial integrity
- [x] Add one-reversal-per-original constraint and immutable reversal RPC.
- [x] Reverse income, expense and transfer with inverse ledger entries.
- [x] Enforce original ownership, idempotency and single-reversal rules.
- [x] Add transaction-history reversal action.
- [x] Reversal integration test passes.
- [ ] Concurrent double-reversal test and reversal detail UX.

## Phase 7 — Savings and planning
- [x] Add append-only savings goal allocation entries.
- [x] Add contribution/release RPC with wallet locking, currency and available-balance checks.
- [x] Add security-invoker goal balance view and progress UI.
- [x] Savings allocation integration test passes.
- [ ] Allocation history UI and recurring contribution scheduler.

## Phase 8 — Analytics and reporting
- [x] Add WIB daily cashflow aggregation separated by currency and transaction kind.
- [x] Add paginated CSV export across date ranges and filters.
- [x] Add CSV quoting and spreadsheet formula-injection tests.
- [ ] PDF statement, monthly comparison charts and export browser E2E.

## Phase 9 — Receipt intelligence
- [x] Add private receipts bucket with per-user upload/read/delete Storage policies.
- [x] Add receipt metadata table with RLS and least-privilege grants.
- [x] Guard receipt-to-transaction links so a receipt cannot reference another user's transaction.
- [x] Add camera/file upload inbox with 5 MB limit.
- [x] Receipt security integration test passes.
- [ ] OCR provider integration, extraction confidence, review/correction UI and explicit post-to-ledger confirmation.

## Phase 10 — PWA and offline
- [x] Add manifest, app icon, production service worker and app-shell fallback.
- [x] Exclude Auth, REST, Storage and Functions API paths from service-worker caching.
- [ ] Install prompt, PWA audit, update lifecycle tests and offline draft synchronization.
- Offline financial writes remain disabled until encryption, conflict resolution and idempotent replay are implemented.

## Phases 11–14 — Planned
- Phase 11 Family Finance: household membership, invitations, explicit resource sharing, role-aware RLS and audit trail. No shared access is enabled.
- Phase 12 AI Finance Assistant: server-side provider orchestration, typed suggestions, uncertainty and explicit user confirmation. No AI provider configured.
- Phase 13 Currency Intelligence: immutable FX quote snapshots and audited cross-currency conversion. No live FX provider configured.
- Phase 14 Production readiness: separate production project, Auth, backups, deployment, monitoring, rate limits and privacy/recovery gates. Not production-ready.

## Concurrency hardening — next verification gate
- [x] Publish a two-independent-session concurrency runbook covering identical idempotency replay, same-key payload conflict, independent writes to one wallet, concurrent double reversal and reversal replay.
- [ ] Execute the runbook against the Free development database using two genuinely independent sessions and retain SQLSTATE/result evidence.
- [ ] Do not mark concurrency complete based on sequential SQL integration tests; the current Phase 5/6 tests remain sequential.
- Runbook: [CONCURRENCY_TEST_PLAN.md](./CONCURRENCY_TEST_PLAN.md).

## CI and deployment
- GitHub Actions validates tests and production build on pushes and pull requests.
- CI run 90 for receipt ownership/security tests passed, including npm tests and production build. Earlier runs for savings allocation, CSV export and PWA shell also passed. Later documentation-only commits were queued/in progress at the time of this update.
- No hosting provider/domain is configured.
- No Android SDK/native packaging environment has been verified.

## Remaining release gates
- Concurrent transaction and idempotency race tests.
- Full browser E2E and hosted Auth verification.
- OCR extraction/review/confirmation.
- Offline draft encryption and sync conflict strategy.
- Family, AI and FX features require separate security designs and provider decisions.
- Production environment, backup restore drill, monitoring, privacy and account deletion policy.

## UX and allocation guidance — 2026-12-29
- [x] Refresh the workspace visual layer to a tactical dark finance-terminal direction with responsive overrides and reduced-motion support.
- [x] Add a visible three-priority allocation illustration, calculated with integer arithmetic and separated by currency.
- [x] Clearly label the 50 / 20 / 30 split as starter guidance, not AI, not a universal rule, and not an executed allocation.
- [x] Document the UI system, recommendation evidence hierarchy, AI safeguards and UX acceptance criteria in docs/UX_FINANCE_RECOMMENDATION_SPEC.md.
- [x] Document live schema snapshot and backend gaps for OCR, Family Finance, AI, FX, offline and production in docs/DATABASE_BACKEND_GAP_ANALYSIS.md.
- [ ] Make allocation percentages user-configurable and persist preferences only after a dedicated RLS migration and tests.
- [ ] Add monthly comparison charts, accessible chart descriptions, settings screens and modal-based destructive confirmations.

- [x] Extract the allocation arithmetic into a pure BigInt helper with remainder conservation.
- [x] Add unit cases for normal amounts, tiny amounts, zero income and negative-value rejection.
- [ ] Confirm the latest CI run for the helper and UI integration before calling the change verified.
