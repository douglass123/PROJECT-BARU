# UANG KAS — Product Requirements (v0.1)

## Vision
A dependable, understandable personal-finance system for individuals and households, with optional AI assistance. Financial correctness and user control take precedence over novelty.

## Users and primary jobs
1. Individual: record income, expenses and transfers; understand current balances.
2. Planner: set budgets and savings goals; review progress.
3. Household member: share selected wallets or goals through explicit invitations and permissions.
4. Analyst: review trends and forecasts with clear source data and uncertainty.
5. Assistant user: ask questions about their own records and receive explainable suggestions.

## MVP scope (P0)
- Email authentication and profile lifecycle.
- Wallets with currency and opening balance (default zero).
- Income, expense and internal transfer records.
- Immutable, auditable transaction ledger; idempotent writes.
- Dashboard: total per currency, recent activity and empty states.
- Categories and date filters.
- Basic budgets and savings goals.
- Per-user data isolation, RLS and audit metadata.
- Export of the user's own records.

## Subsequent scope
- P1: receipt OCR with user review; AI categorization suggestions; budget alerts; recurring transactions; CSV import.
- P2: household spaces, invitations, per-wallet sharing, comments and shared goals; multi-currency reporting; forecasts with explicit assumptions.
- P3: advanced macro/microeconomic context, optional external market-data providers, native Android packaging and desktop packaging.

## Non-goals for MVP
- Investment execution, trading, credit scoring or automated financial advice.
- AI-created transactions without confirmation.
- Real-time FX rates represented as guaranteed executable rates.
- Family access by default; sharing is always opt-in.
- Blender/Unity features in the core finance product.

## Core acceptance criteria
- A new user sees zero balances and no fabricated transactions.
- Amounts are validated and stored as integer minor units; overflow and invalid precision are rejected.
- Transfer source and destination use the same currency in MVP and net to zero across the user's wallets.
- Income increases wallet balance; expense decreases it.
- A duplicate idempotency key cannot create a second transaction.
- A user cannot read or mutate another user's records through direct API calls.
- AI output is labelled as a suggestion and requires confirmation before persistence.
- Empty, loading, offline and error states are accessible and understandable.

## MVP release gates
1. Database migration applies cleanly to a disposable test database.
2. RLS tests prove cross-user isolation for SELECT/INSERT/UPDATE/DELETE.
3. Ledger invariants and idempotency tests pass.
4. Auth recovery and session expiry paths are tested.
5. Accessibility and responsive checks pass at mobile and desktop widths.
6. No secrets are present in source, build output or client environment variables.

## Metrics
- Transaction creation success rate.
- Ledger reconciliation failures (target: zero).
- RLS negative-test failures (target: zero).
- Median dashboard load time.
- OCR correction rate and AI suggestion acceptance rate (only after those features exist).