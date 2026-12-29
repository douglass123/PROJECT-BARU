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
- [x] Responsive editorial-brutalist dashboard
- [x] Supabase browser client using publishable key
- [x] BigInt money parsing and formatting helpers
- [x] Unit tests for money utilities
- [x] Initial PostgreSQL schema and per-user RLS baseline
- [x] GitHub Actions CI workflow
- [x] Supabase Free development project provisioned in Singapore
- [x] Initial schema and security-hardening migrations applied
- [x] RLS enabled on all seven public tables
- [x] Email/password signup, login, logout, reset-email request and password update from recovery session
- [x] Wallet creation with zero opening balance
- [x] Atomic transaction RPC for income, expense and same-currency transfer
- [x] Idempotency key and payload fingerprint checks
- [x] Wallet ownership, archive-state and currency validation in RPC
- [x] Append-only ledger write path for posted transactions

## Verified database state
- Project: `uang-kas-dev` (`ypcrjsalrmffsgeandye`)
- Region: `ap-southeast-1` (Singapore); provisioned as Free.
- Seven public tables exist and RLS is enabled on all seven.
- `post_financial_transaction` exists as SECURITY DEFINER with empty search_path.
- EXECUTE is denied to PUBLIC and anon; granted to authenticated only.
- RPC validates auth.uid(), input, wallet ownership/currency/archive state, and category ownership/type; locks wallets in deterministic order; writes transaction + ledger legs atomically; rejects mismatched idempotency-key reuse.
- pgcrypto is installed in the `extensions` schema and the digest function resolves.
- Security advisor reports one warning for the intentional authenticated SECURITY DEFINER RPC. The function is the narrow write endpoint because clients must not have direct journal-table mutation access. This is documented and mitigated by explicit checks and narrow EXECUTE grants.
- Performance advisor reports unused-index informational notices on the newly provisioned database.

## Frontend status
- Auth UI supports signup, login, logout, reset-email request and password update from a recovery session.
- Authenticated workspace supports wallet creation and income, expense and transfer posting.
- Balances are calculated from opening balance plus signed ledger entries and displayed separately by currency.
- Transaction history currently displays the latest eight records.
- Category, budget and savings-goal management and FX-converted reporting are not yet implemented.
- Signup confirmation and recovery links depend on allowed redirect URLs and Auth email configuration in Supabase Dashboard.

## Configuration
- Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in local `.env.local`.
- Never commit `.env.local`, service-role keys or provider secrets.
- Publishable key is public client configuration, not an admin credential.

## Remaining gates
- Add two-user RLS integration tests and end-to-end financial ledger tests.
- Add idempotency/retry, concurrent-write, transfer-conservation and negative-authorization tests.
- Configure and test email confirmation/recovery redirect URLs in Supabase Auth.
- Add profile editing, category management, budget and savings-goal CRUD.
- Add browser E2E tests, dependency audit and production deployment workflow.
- Add receipt OCR, family sharing and AI forecasting only after finance core is tested.

## CI and deployment
- Latest GitHub Actions CI run for frontend changes passed unit tests and production build.
- No hosting provider/domain is configured.
- No Android SDK/native packaging environment has been verified.
