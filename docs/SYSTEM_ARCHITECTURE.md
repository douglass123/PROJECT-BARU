# System Architecture (v0.1)

## Architecture decision
Start with a modular monolith. Split services only when independent scaling, ownership or operational boundaries justify it.

## Logical components
- Web client: React/TypeScript; presentation, form state, local validation and accessible navigation.
- Domain modules: accounts, wallets, ledger, transactions, budgets, goals, reporting and household sharing.
- Data access: typed Supabase client; all authorization enforced by PostgreSQL RLS, not by client-side filtering.
- Trusted server layer: Supabase Edge Functions / Postgres RPC for privileged operations, provider calls, OCR orchestration and webhooks.
- PostgreSQL: canonical financial records, constraints, indexes, audit metadata and transactional operations.
- Storage: private receipt objects with per-user access policies.
- External providers: AI and FX/news sources behind server-side adapters; provider credentials never reach the browser.

## Request flow
1. Client obtains a Supabase Auth session.
2. Client calls the Data API or a narrowly scoped RPC with the session JWT.
3. PostgreSQL evaluates RLS using the authenticated subject.
4. Financial write RPC validates ownership, currency, amount, idempotency and ledger invariants inside one database transaction.
5. Client refreshes canonical state from the database; optimistic UI never becomes authoritative.

## Trust boundaries
- Browser is untrusted. Treat every input and client claim as hostile.
- Publishable/anon key is public by design; RLS is mandatory.
- Service-role credentials are server-only and must never be shipped to the client.
- AI provider responses and OCR text are untrusted input.
- Uploaded files are private by default and must be size/type checked.

## Data consistency
- Integer minor units for money; no floating-point arithmetic for ledger amounts.
- Store currency code with every wallet and transaction.
- Use database transactions and unique idempotency keys for writes.
- Persist timestamps as timestamptz in UTC; render in the user's locale.
- Keep financial journal entries append-only. Corrections use reversal/adjustment entries.

## Deployment topology
- Preview: isolated app build and disposable/test database.
- Staging: separate Supabase project and deployment secrets.
- Production: separate Supabase project, protected main branch, reviewed migrations, backups and monitoring.
- No production migration is run from an unreviewed feature branch.

## Decisions deferred
- Household membership schema and granular share permissions.
- FX provider and rate provenance/refresh policy.
- AI provider routing and retention policy.
- Native Android packaging strategy after web MVP stabilizes.