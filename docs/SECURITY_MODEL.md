# Security Model (v0.3)

## Authentication
- Supabase Auth email/password; hosted environments should require email confirmation.
- Frontend supports signup, login, logout, reset-email request and password update from a recovery session.
- Supabase client manages session persistence and refresh.
- User-editable user_metadata is presentation-only and never used for authorization.
- Consider MFA for household owners and privileged actions.

## Authorization
- RLS is enabled on every exposed user-owned table.
- Policies use auth.uid() and database-derived ownership.
- Hidden UI controls and client-side filters are not security boundaries.
- Service-role keys remain server-only.
- Household sharing is disabled until explicit membership and permission policies are implemented and tested.
- `budget_spending_summary` and `cashflow_daily_summary` are `security_invoker=true` views, so underlying budgets and transaction RLS applies to the caller. SELECT is granted to `authenticated` only; `anon` has no access. The cashflow view groups by WIB day, currency and kind, and never mixes currencies.
- Budget category trigger validates an expense category belonging to the budget owner or a shared system category. Its helper function has EXECUTE revoked from PUBLIC, anon and authenticated; it is invoked only by the PostgreSQL trigger.

## Privileged transaction endpoint
- Authenticated clients have SELECT-only SQL privileges on financial_transactions and ledger_entries. Direct INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES and TRIGGER privileges are revoked from PUBLIC, anon and authenticated.
- public.post_financial_transaction is an intentional, narrowly scoped SECURITY DEFINER RPC: multi-row journal writes must be atomic while clients cannot write journal tables directly.
- The function pins search_path = '', fully qualifies relations, derives identity from auth.uid(), validates owner/currency/archive state, validates category ownership/type, locks wallet rows deterministically and writes all ledger legs atomically.
- EXECUTE is revoked from PUBLIC and anon and granted only to authenticated.
- The Supabase security advisor warns because authenticated users can execute a SECURITY DEFINER function. This is an intentional privileged endpoint, documented and constrained; it is not a zero-warning security posture.
- Never add direct journal-table mutation grants or RLS write policies.
- Future reversals must be compensating entries with separate authorization and audit tests.

## Secrets
- Commit only .env.example with empty placeholders.
- Ignore .env, .env.local, service keys, database URLs, signing keys and provider secrets.
- Rotate any credential accidentally committed; deleting a commit does not guarantee secret revocation.

## Data protection
- HTTPS in transit.
- Private receipt storage with short-lived signed URLs.
- Validate file MIME type, extension, size and content.
- Minimize PII in logs; never log passwords, access tokens, full receipts or bank credentials.
- Define retention, export and deletion policies before public launch.

## Financial integrity
- Use atomic database operations, idempotency keys and append-only ledger entries.
- Keep posted journal tables read-only to clients; use narrow RPC operations.
- Audit security-sensitive changes and monitor anomalous write volume.

## Release checklist
- RLS enabled and negative tests pass for all tables.
- Storage policies prevent cross-user object access.
- No secrets in Git history or frontend build.
- Dependency audit and static analysis clean.
- Backups and restore procedure tested.
- Auth confirmation, recovery, MFA policy and rate limits configured.
- Threat model reviewed against OWASP Top 10.
