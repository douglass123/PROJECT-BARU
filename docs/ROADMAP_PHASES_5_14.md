# UANG KAS — Roadmap Tahap 5–14

Updated: 2026-12-29

This roadmap is the delivery contract for the next ten stages. A stage is complete only when implementation, database migration (when applicable), automated tests, security review, documentation and CI evidence exist. A planned provider integration is not considered implemented merely because its interface exists.

## Product invariants

1. PostgreSQL is the financial source of truth.
2. Posted transaction and ledger rows are append-only from client roles. Corrections create compensating entries.
3. All money calculations use integer minor units / BigInt. No floating-point arithmetic for posted amounts.
4. IDR, JPY and USD remain separate unless an explicit FX quote, source and timestamp are available.
5. Transfers are not income or expenses.
6. RLS and table grants are both required. Private files use private Storage buckets and per-user object policies.
7. AI and OCR can propose data; only an explicit user action can post a financial transaction.
8. Family access is opt-in and must not expose private wallets or goals by default.
9. PWA offline caching must never cache private financial API responses or authenticated documents.
10. Free-tier Supabase resources only unless the owner explicitly approves a change.

## Stage 5 — Reliability and security

**Status: Core implementation and database verification complete; concurrency and browser E2E remain open.**

Delivered:
- Revoked anon grants on all seven original user-data tables.
- Replaced broad authenticated table grants with least-privilege grants.
- Moved the privileged journal function to the non-exposed private schema. The public PostgREST RPC is now a SECURITY INVOKER façade.
- Supabase Security Advisor currently returns zero lints.
- Added two-user tests for profiles, wallets, categories, budgets and savings goals, plus cross-owner insert/update/delete denial and journal write denial.

Remaining exit criteria:
- True concurrent sessions for same-key and different-key posting races.
- Full browser E2E for signup, email verification, recovery, CRUD and posting.
- Verify email redirect allowlist and mail delivery on the hosted Auth configuration.
- Expand assertions for every column-level privilege and anonymous access path.

## Stage 6 — Financial integrity

**Status: Reversal RPC and UI implemented; integration test passes.**

Delivered:
- reversal_of_transaction_id with a unique partial index: one original transaction can be reversed at most once.
- Private reverse_financial_transaction function and public invoker façade.
- Reversal writes inverse ledger entries and keeps the original journal immutable.
- Reversal idempotency and ownership checks.
- UI action in transaction history with an optional reason.

Remaining exit criteria:
- UX confirmation dialog instead of browser prompt.
- Reversal reason and original/reversal pair detail screen.
- Test concurrent double-reversal from two sessions.
- Add a formal period-close / locked-period policy before supporting accounting-grade closed books.

## Stage 7 — Savings and planning

**Status: Virtual-envelope allocation implemented and tested.**

Delivered:
- Append-only savings_goal_allocation_entries.
- Contribution and release operations through a private RPC.
- Wallet locking, same-currency validation, wallet-available-balance checks and goal-balance checks.
- savings_goal_balances security-invoker view.
- UI progress, allocation and release controls.

Important semantic:
- A contribution is a virtual earmark, not a bank transfer. The underlying wallet ledger balance does not change. The app reduces the wallet's available-to-allocate amount to avoid allocating the same money to multiple goals.
- Users must move money between actual bank accounts in their bank, or use a separate wallet transfer, if they want a physical movement of funds.

Remaining exit criteria:
- Add allocation history per goal and per wallet.
- Add allocation reversal/adjustment with append-only entries.
- Add recurring savings plans only after scheduler and missed-run semantics are defined.

## Stage 8 — Analytics and reporting

**Status: Daily cashflow aggregate and paginated CSV export implemented.**

Delivered:
- WIB day/currency/kind aggregate view, security-invoker.
- Currency-separated income, expense and net totals; transfers excluded.
- Paginated transaction CSV export across the selected date range and filters.
- CSV quoting and spreadsheet formula-injection protection.

Remaining exit criteria:
- PDF statement with explicit currency sections.
- Monthly comparisons and category trend charts.
- Export of budgets, goals and allocation history.
- Browser test for exports larger than 1,000 rows.

## Stage 9 — Receipt intelligence

**Status: Private receipt upload inbox implemented; OCR extraction and posting workflow pending.**

Delivered:
- Private receipts Storage bucket; 5 MB limit and image/PDF MIME allowlist.
- Object policies isolate uploads, reads and deletes by authenticated owner folder and owner ID.
- receipt_documents metadata table with RLS and least-privilege grants.
- Database trigger prevents linking a receipt to another user's financial transaction.
- Camera capture / file selection UI and receipt inbox.

Not implemented yet:
- OCR provider / model integration.
- Merchant/date/amount extraction and confidence scores.
- Review screen and correction workflow.
- Explicit Create transaction confirmation using the financial RPC.

Privacy rule:
- Receipt files can contain bank details and personal data. Keep the bucket private, use short-lived signed URLs only when needed, never cache receipt files in the PWA shell, and never send receipt images to an AI provider without a configured provider, retention review and user-facing disclosure.

## Stage 10 — PWA and offline behavior

**Status: Installable PWA shell implemented; offline financial editing is intentionally not enabled.**

Delivered:
- Web app manifest, icon and production service-worker registration.
- App-shell caching and navigation fallback.
- Explicit exclusion of Auth, REST, Storage and Functions API paths from service-worker caching.

Remaining exit criteria:
- Add browser install-prompt UX and PWA audit.
- Test update lifecycle and stale asset recovery.
- Offline draft queue with encrypted local storage, explicit pending state and replay idempotency.
- Conflict resolution and logout cleanup before offline writes can be enabled.

Security rule:
- Never store access tokens, receipts, balances or raw financial records in the service-worker cache. Offline mode currently means app shell only, not offline access to financial data.

## Stage 11 — Family Finance

**Status: Design only; no shared-data access enabled.**

Implementation order:
1. Household and membership model with owner/admin/editor/viewer roles.
2. Single-use invitation tokens stored as hashes, with expiry and revocation.
3. Explicit resource grants per wallet, budget and goal.
4. Membership-aware RLS using non-exposed authorization helpers and narrowly scoped permissions.
5. Append-only family activity log and member removal flow.
6. Two-household / two-user adversarial tests before any UI is released.

Acceptance criteria:
- Personal wallets remain private unless explicitly shared.
- Joining a household does not expose historical personal transactions by default.
- Member removal immediately blocks new reads/writes at the database layer.
- No role can mutate another member's personal wallet or ledger.
- Household data export and leave/delete semantics are documented.

## Stage 12 — AI Finance Assistant

**Status: Design only; no AI provider key or automated financial action configured.**

Architecture:
- Server-side orchestration only; provider secrets never reach the browser.
- Input context is minimized and limited to user-authorized data.
- Output is a typed proposal: category suggestion, cashflow forecast, anomaly explanation or savings scenario.
- AI output is stored separately from the ledger and marked as generated/unverified.
- Posting always requires user confirmation and uses the existing transaction RPC.
- Every prompt and output follows a retention policy; users can disable AI.

Acceptance criteria:
- AI cannot call arbitrary SQL or write ledger rows.
- AI cannot treat user-uploaded receipt text as system instructions.
- Every recommendation includes data window, assumptions and uncertainty.
- Forecast quality is measured against a holdout period before it is shown as predictive.

## Stage 13 — Currency intelligence

**Status: Design only; no live FX provider configured.**

Architecture:
- Immutable FX quote snapshots: base currency, quote currency, rate, provider, fetched_at, expires_at and source reference.
- Use decimal/numeric precision for rates; never convert through JavaScript floating-point for posted accounting values.
- Display converted estimates separately from native-currency balances.
- FX conversion transaction must have two explicit currency legs, quote ID, rate and rounding policy.
- Historical transactions are never silently revalued when the market rate changes.

Acceptance criteria:
- Rate freshness and stale-rate warnings.
- Provider failure fallback and source attribution.
- Deterministic rounding tests for IDR/JPY/USD.
- Reconciliation tests for both currency legs and realized FX differences.
- No FX provider or paid API is enabled without explicit owner approval.

## Stage 14 — Production readiness

**Status: Not production-ready.**

Required gates:
- Separate production Supabase project and secrets; do not reuse development project credentials.
- Auth redirect allowlist, verified sender and recovery flow tested.
- Database migration review, restore drill and backup policy.
- CI: tests, typecheck/build, dependency audit and migration assertions.
- Hosting/domain/HTTPS, security headers, CSP, monitoring and error reporting.
- Rate limits for Auth, receipt upload and AI endpoints.
- Privacy notice, data export, account deletion, retention and incident response.
- Android/iOS packaging only after platform-specific signing and build environments are available.

No production deployment is implied by the PWA shell or successful CI build.

## Current release gate

The app can be used as a development prototype for authenticated wallet and ledger workflows, budgets, goal allocations, reports, receipt upload and PWA shell. Do not treat it as a production financial service until Stage 5 concurrency/E2E, Stage 9 OCR review flow, Stage 10 offline policy, and Stage 14 release gates are closed.
