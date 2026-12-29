# Implementation Status

Updated: 2026-12-29

## Phase 2 — Requirements and architecture
- [x] Product requirements and prioritized scope
- [x] Modular-monolith architecture and trust boundaries
- [x] Financial ledger invariants and money precision rules
- [x] AI safety and data-minimization principles
- [x] Security model and release gates
- [x] Editorial-brutalist design tokens

## Phase 3 — Greenfield foundation
- [x] React + TypeScript + Vite app shell
- [x] Responsive dashboard shell and empty states
- [x] Optional Supabase client bootstrap
- [x] BigInt-based money parsing and formatting helpers
- [x] Initial unit tests for money utilities
- [x] Initial PostgreSQL schema and per-user RLS baseline
- [x] GitHub Actions CI workflow
- [x] Supabase Free development project provisioned in Singapore
- [x] Initial schema migration applied and verified
- [x] RLS enabled on all seven public tables
- [x] Signup trigger function execution revoked from client roles
- [x] Foreign-key lookup indexes added
- [x] Supabase security advisor re-run with no findings

## Verified database state
- Project: `uang-kas-dev`
- Project ref: `ypcrjsalrmffsgeandye`
- Region: `ap-southeast-1` (Singapore)
- Status at provisioning: `ACTIVE_HEALTHY`
- Seven public tables exist: profiles, wallets, categories, financial_transactions, ledger_entries, budgets, savings_goals.
- RLS is enabled on all seven tables.
- Financial transactions and ledger entries are intentionally SELECT-only for authenticated clients until a secure atomic RPC is implemented.
- Security advisor: no findings after hardening the signup trigger function.
- Performance advisor: only unused-index notices are currently reported on the empty/new database; foreign-key index warnings were addressed.

## Configuration
- Frontend uses public Supabase URL + publishable key only.
- Configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in local `.env.local` (or deployment environment).
- Never commit `.env.local`, service-role keys, or provider secrets.

## Remaining security and product gates
- Implement atomic, idempotent transaction RPC with wallet ownership/currency checks.
- Add two-user RLS integration tests and ledger immutability tests.
- Add auth UI and complete signup/recovery/session-expiry flows.
- Add browser E2E tests, dependency audit, and production deployment workflow.
- Add receipt OCR, family sharing, and AI forecasting only after core finance integrity is tested.

## CI and deployment
- A previous GitHub Actions run passed the unit-test and production-build steps.
- The most recent schema documentation update has been committed; verify its associated workflow run before treating it as the latest CI pass.
- No hosting provider/domain is configured.
- No Android SDK/native packaging environment has been verified.
