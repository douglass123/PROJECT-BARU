# UANG KAS — Project Memory & Deployment Archive

**Archive date:** 2026-12-30  
**Repository:** https://github.com/douglass123/PROJECT-BARU  
**Default branch:** main  
**Product status:** Development MVP; not production-ready  
**Purpose:** Consolidated project decisions, user requirements, implementation state, security/financial invariants, roadmap, and deployment handoff. This document is the durable project memory; update it whenever a material product or architecture decision changes.

---

## 1. Product vision and scope

UANG KAS is a privacy-first, multi-currency personal finance and savings workspace. The intended experience is richer than a simple cash ledger: wallet balances, income/expenses/transfers, budgets, goals, planning recommendations, receipt capture, later family savings collaboration, and carefully governed AI/FX intelligence.

The product is a financial recordkeeping and planning tool. Hosting it does not make it a bank, e-wallet, payment processor, custodian, or regulated financial institution.

### Core principles
- PostgreSQL is the source of truth for financial records.
- Start every new wallet at zero; never fabricate or seed balances.
- Use integer minor units and BigInt for all money arithmetic; never floating point for posted amounts.
- IDR is the default presentation currency; also support JPY and USD.
- Keep native-currency balances and reports separate. Never add IDR + JPY + USD without a specific, timestamped FX quote and explicit conversion snapshot.
- Transfers are not income or expenses.
- Posted journal history is append-only from client roles. Correct mistakes with compensating reversals, never by editing/deleting posted entries.
- AI/OCR outputs are suggestions only. A user must review and explicitly confirm before any financial mutation.
- Family sharing is opt-in and resource-scoped; membership alone must not expose all personal finance data.
- PWA caches public app shell/static assets only, never private financial API responses, Auth, Storage objects, or tokens.
- User asked to keep platform costs at the Free tier; do not provision paid resources or enable billable services without explicit approval.

## 2. Design and UX direction

### Current direction
Premium tactical dark finance terminal: a restrained competitive-game HUD / trading-terminal influence, not a clone of a specific game or brokerage.

- Canvas graphite: #0B0F14; raised panels: #141A22; borders: #293340.
- Primary action: signal lime #B7F34A.
- Warning/action accent: orange-red #FF6848.
- Negative: coral #FF6D78; tertiary chart: cool blue #7FA7FF.
- Typography: Rajdhani for display, Space Grotesk for body, IBM Plex Mono for data.
- Sharp geometry, thin separators, compact labels, tabular numeric alignment, high contrast.
- Avoid glassmorphism, excessive gradients, decorative blur, and over-rounded cards.
- Purposeful motion only: short transitions, skeleton loading, progress feedback; respect prefers-reduced-motion.
- Mobile: bottom navigation, single-column cards, touch targets >=44px, no horizontal overflow.
- Acceptance widths: 360px, 390px, 768px and 1440px.

### Three-priority budget guidance
Current illustration: Primer 50%, Sekunder 20%, Tersier 30%.
- Primer: essential needs and committed obligations.
- Sekunder: emergency buffer, savings goals and debt reduction.
- Tersier: flexible/discretionary spending.
This is a starter framework, not a universal rule or AI advice. It is not an executed allocation. Future requirement: editable per user, percentages must sum to 100% (or 10,000 basis points), ability to pause/hide guidance, and persist under RLS after migration/tests.

Calculation must use posted, non-reversed income in selected period, independently per currency, integer minor units, deterministic remainder conservation. Transfers, reversals, virtual goal allocations and unposted receipts are not income. Zero/missing income must show zero/no-data, not estimates.

## 3. Stack and architecture

- Frontend: React + TypeScript + Vite.
- Backend: Supabase Auth, PostgreSQL, private Storage.
- Tests: Vitest and SQL integration tests; GitHub Actions validates tests/build.
- Hosting target: Vercel.
- Source control: GitHub repository `douglass123/PROJECT-BARU`.
- PWA: manifest, icon, service worker and app-shell caching.
- No Edge Functions currently deployed for OCR or AI.
- Browser client uses Supabase publishable key only. Never place service-role/secret keys, DB passwords, AI provider keys or other secrets in VITE_* variables or Git.

## 4. Current Supabase development environment

- Project name: `uang-kas-dev`
- Project ID: `ypcrjsalrmffsgeandye`
- Organization: `douglass123's Org`
- Organization ID: `bbbimhcppyjmhqgjwyri`
- Region: Singapore / ap-southeast-1
- Plan: Free
- PostgreSQL: 17.12
- Project state last recorded: ACTIVE_HEALTHY
- Live migration history: 16 schema migrations through receipt ownership guard.
- Current project has no production users / zero financial user rows in the inspected snapshot and 15 shared system categories.
- Do not point a public production environment at this development project. A separate production Supabase project is required.
- Creating a separate production Supabase project requires user confirmation of organization and Free tier; no paid plan/resources without explicit approval.

## 5. Verified database schema and security

Nine public tables have RLS enabled:
1. profiles
2. wallets
3. categories
4. financial_transactions
5. ledger_entries
6. budgets
7. savings_goals
8. savings_goal_allocation_entries
9. receipt_documents

Security facts last verified:
- anon has no table privileges on private UANG KAS user-data tables.
- authenticated has least-privilege grants; posted financial_transactions and ledger_entries are SELECT-only.
- Private journal functions reside in non-exposed `private` schema; public RPCs are SECURITY INVOKER façades.
- Private functions pin search_path to empty, fully qualify relations, derive identity from auth.uid(), validate ownership and operation shape, and grant EXECUTE only to authenticated.
- Security Advisor returned zero lints after moving privileged functions into private schema.
- Performance Advisor had eight informational unused-index notices; do not remove indexes without workload evidence.
- Security-invoker views: budget_spending_summary, cashflow_daily_summary, savings_goal_balances; SELECT only for authenticated, anon denied.
- Receipt Storage bucket is private, max 5 MB, JPEG/PNG/WEBP/PDF allowlist. Object paths use authenticated user UUID; Storage RLS restricts read/delete to owner. Receipt metadata has RLS and transaction-owner guard.
- Do not expose private schema through PostgREST or grant EXECUTE to PUBLIC/anon.
- Never grant direct journal mutation or add write policies for posted transaction/ledger tables.

## 6. Financial engine invariants

### Supported operations
- Income: credit one destination wallet.
- Expense: debit one source wallet.
- Transfer: debit source and credit destination, same owner and currency.
- Reversal: compensating transaction with inverse ledger entries; original remains unchanged.
- Savings-goal contribution/release: append-only virtual envelope allocations; do not move money between bank accounts or change wallet ledger balance.

### Posting RPC
Client calls `supabase.rpc("post_financial_transaction", ...)`.
- kind: income, expense, transfer.
- amount_minor: positive integer serialized as decimal string.
- currency: IDR, JPY, USD.
- source wallet required for expense/transfer; destination required for income/transfer.
- optional category must belong to user or be system category and match transaction kind.
- description max 500 chars; occurred_at must remain stable on retry.
- idempotency key 8–128 chars; reuse same key for same retry.
- Same key + same payload returns original transaction UUID; same key + different payload raises conflict.
- Ownership, active wallet, currency, category and operation shape validated server-side.
- Wallet rows are locked deterministically; transaction and ledger legs commit atomically.

### Reversal RPC
`reverse_financial_transaction`
- Original must belong to user and be income/expense/transfer.
- At most one reversal per original.
- Original transaction and ledger entries are never updated/deleted.
- Each original ledger leg is copied with opposite sign; transfer reverses both sides.
- Reason max 500 chars; retry uses idempotency key.

### Savings goal RPC
`allocate_savings_goal`
- Goal and wallet must belong to authenticated user; currencies must match.
- Contribution earmarks wallet balance as virtual envelope; it does not move cash.
- Available-to-allocate = wallet ledger balance minus existing earmarks for that wallet.
- Contribution cannot exceed available-to-allocate; release cannot exceed goal balance.
- Progress is signed sum of allocation entries, not client counter.

### Precision/reporting
- Positive integer within BIGINT bounds.
- IDR/JPY have zero fractional minor digits; USD has two.
- Wallet balance = opening balance + sum(signed ledger entries).
- Transfers and reversals excluded from income/expense cashflow totals.
- Budget spend uses posted expenses in matching currency/window.
- Cashflow is aggregated by Asia/Jakarta (WIB) calendar day, currency and kind.
- CSV export paginates all transactions for selected range/filter; escape fields and mitigate spreadsheet formula injection.
- Unknown write outcomes must be reconciled before a new operation is submitted.

## 7. Implemented product capabilities

- Email/password signup, login, logout, password reset email and password update from recovery session.
- Wallet creation with zero opening balance.
- Income, expense, same-currency transfer through atomic RPC.
- Idempotency key + request fingerprint validation.
- Append-only journal and immutable reversal with inverse ledger entries.
- Categories: 15 shared system categories (6 income, 9 expense) plus user category CRUD.
- Budget CRUD and expense-category validation.
- Savings goals with virtual envelope contributions/releases and progress.
- Transaction history, date filters, category selection.
- Currency-separated IDR/JPY/USD cashflow reporting.
- Paginated CSV export with escaping and formula-injection mitigation.
- Receipt inbox camera/file upload to private Storage and metadata listing/deletion, 5 MB cap.
- PWA manifest, app icon, service worker and app-shell cache; Auth/REST/Storage/Functions excluded.
- Tactical dark finance terminal visual refresh.
- Three-priority allocation illustration (50/20/30) and pure BigInt helper with remainder conservation; unit cases for normal/tiny/zero/negative income.
- Vercel config includes SPA rewrite and security headers; cache controls for service worker/webmanifest.
- Private-app metadata currently uses noindex/nofollow/noarchive.

## 8. Not implemented / release gates

### Reliability and security (P0)
- Execute concurrency runbook using two genuinely independent DB sessions: same idempotency replay, same-key different payload conflict, concurrent wallet writes, concurrent double reversal, reversal replay. Retain SQLSTATE/result evidence.
- Browser E2E for signup, email confirmation, login, recovery, wallet creation, transaction posting, reversal, sign-out, session expiry/refresh and cross-user isolation.
- Hosted Auth redirect allowlist and email provider verification.
- Migration replay against disposable database; backup restore drill.
- Server-side rate limits and structured redacted error reporting.
- Dependency audit, accessibility audit, committed lockfile.

### Product features
- Receipt OCR provider, confidence per extracted field, review/correction flow, explicit post-to-ledger confirmation.
- Family Finance: households, invitations, resource-level grants, role-aware RLS, audit trail, revocation behavior.
- AI Finance Assistant: opt-in consent, server-side provider adapter, minimal financial context, schema validation, evidence and uncertainty; never directly mutate money.
- Currency intelligence/live FX provider: immutable quote snapshots (base, quote, rate, provider, fetched_at, expires_at, precision); explicit paired ledger entries for conversion; never silently revalue history.
- Allocation preferences editable and persisted with basis points sum exactly 10,000.
- Allocation history UI, recurring contribution scheduler with idempotent missed-run recovery.
- PDF statements, monthly comparison charts, accessible chart descriptions.
- PWA install prompt, update lifecycle tests; offline draft sync only after encryption, conflict resolution and idempotent replay.
- Settings screens, accessible destructive confirmations.
- Monitoring, alerting, privacy notice, support contact, export/account deletion and incident response.

### Production
- Separate production Supabase project, separate credentials and migration review.
- Configure Auth Site URL and redirect allowlists for production and preview.
- Verified email delivery, backups and restore drill.
- Security review, rate limits, monitoring, privacy/account deletion policy.
- Deployment verification, HTTPS/domain, rollback rehearsal.
- Do not call product production-ready until all release gates are passed.

## 9. AI recommendation safeguards

Evidence hierarchy:
1. User's posted transactions, budgets, wallet balances and goal allocations.
2. User-confirmed recurring obligations/preferences.
3. Deterministic calculations and explicit scenarios.
4. Named, dated, reputable external sources with jurisdiction.
5. AI interpretation as a hypothesis with uncertainty.

Required safeguards:
- Server-side provider adapter; no provider secret in browser.
- Explicit opt-in before sending personal finance data externally.
- Minimize data sent; per-user authorization before retrieval.
- Strict typed output: recommendation, rationale, evidence references, assumptions, confidence/uncertainty, period and action.
- Validate model output; never execute model SQL/tool instructions.
- No investment/trading action recommendations in budgeting assistant.
- Dismiss/correct/explain/feedback controls.
- AI suggestions never create/edit/transfer/reverse/allocate money without explicit user confirmation.
- Store minimal recommendation metadata and define retention/deletion.

## 10. Deployment history and current status

### Repository CI/CD
- Workflow: `.github/workflows/deploy.yml` (consolidated validation + deploy).
- `vercel.json`: SPA rewrite to index.html, security headers and service-worker/webmanifest cache controls.
- `README.md` and `docs/DEPLOYMENT_RUNBOOK.md` document Vercel.
- Workflow tests and builds first. PRs target Preview; pushes to main target Production only if Vercel secrets exist.
- Required GitHub Actions secrets in the existing workflow: VERCEL_TOKEN, VERCEL_ORG_ID, VERCEL_PROJECT_ID.
- Production guard requires VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in pulled production env and rejects dev project ID `ypcrjsalrmffsgeandye`.
- Workflow uses Vercel CLI `@latest`; pin an exact reviewed CLI version before hardening production CI.

### Latest known GitHub Actions result
- Run ID: 52549048176, commit `e6b64ebae9c27915e03ed0cf3bf3f5f5eb5503b8`.
- Test and build job: SUCCESS (install, unit tests, production build).
- Deploy to Vercel job: job conclusion SUCCESS but credential check found missing Vercel secrets; checkout/pull/build/publish steps were SKIPPED. This is not a deployment.
- Earlier CI run 52548914002 also passed validation/build.
- Actions URL: https://github.com/douglass123/PROJECT-BARU/actions

### Vercel connection blocker discovered 2026-12-30
- Vercel connector account has one Hobby team:
  - team ID: `team_AMZyzuirOb1L3iyhkH1vKVdD`
  - team slug: `captainabimanyu173-9681`
  - team display name: `captainabimanyu173-9681's projects`
  - plan: Hobby.
- No linked Vercel Git projects were listed for the team.
- Attempt to create/link project `uang-kas` from GitHub repo failed with explicit Vercel API error: **“You need to add a Login Connection to your GitHub account first.”**
- Therefore Vercel account connection is present, but GitHub Login Connection / GitHub repository authorization is missing.
- Next user action: connect the GitHub account as a Login Connection in Vercel/ChatGPT connector flow, and ensure the Vercel GitHub App has access to repository `douglass123/PROJECT-BARU`. Then retry `create_git_project`.
- Do not ask the user to paste GitHub or Vercel tokens into chat.
- Official Vercel guidance: Git integration requires GitHub account/repository access; connected repo pushes create previews and production deployments. See https://vercel.com/docs/git and https://vercel.com/docs/git/vercel-for-github.

### Deployment safety decision
- Start with a Preview deployment only, connected to dev Supabase for internal synthetic-data testing.
- Do not expose a production deployment or real users to the dev Supabase project.
- For production, provision a separate Supabase Free project after confirming the organization and apply reviewed migrations.
- Keep app private/noindex until privacy/security gates and user-facing policy are complete.

## 11. Key repository files

- `README.md`
- `docs/IMPLEMENTATION_STATUS.md`
- `docs/ROADMAP_PHASES_5_14.md`
- `docs/FINANCIAL_ENGINE_SPECIFICATION.md`
- `docs/SECURITY_MODEL.md`
- `docs/DATABASE_BACKEND_GAP_ANALYSIS.md`
- `docs/UX_FINANCE_RECOMMENDATION_SPEC.md`
- `docs/DEPLOYMENT_RUNBOOK.md`
- `docs/CONCURRENCY_TEST_PLAN.md`
- `.github/workflows/deploy.yml`
- `vercel.json`

## 12. Next execution checklist

1. User connects GitHub Login Connection and grants Vercel GitHub App access to `douglass123/PROJECT-BARU`.
2. Retry linking repo to Vercel project `uang-kas` in Hobby team `captainabimanyu173-9681`.
3. Configure Preview env vars using development Supabase URL + publishable key only; never expose secret/service role key.
4. Trigger and inspect Preview build; test UI routes, auth redirects, wallet/transaction flows, mobile layout and browser console.
5. Fix issues found and update archive/status docs.
6. Run concurrency tests and browser E2E.
7. Confirm user/org before creating separate Supabase production Free project.
8. Configure production Auth, environment variables, backup/monitoring/privacy gates.
9. Stage and verify a production deployment; only then release/promote.

---

## 13. Decision log

- 2026-12-29: user chose Supabase Free only; development project `uang-kas-dev`, Singapore.
- 2026-12-29: user asked for UI/UX, database/backend and frontend focus, and wanted development completed toward deployment.
- 2026-12-29: tactical dark finance-terminal UI and three-priority allocation illustration added.
- 2026-12-29: CI consolidated into one workflow; final known run 52549048176 passed tests/build but skipped deploy due missing Vercel credentials.
- 2026-12-30: Vercel Hobby team discovered; GitHub link attempt blocked because GitHub Login Connection is not configured.
- 2026-12-30: this archive consolidates project-specific memory and repository documentation. Keep it current as implementation proceeds.
