# Security Model (v0.2)

## Authentication
- Supabase Auth email/password; hosted environments should require email confirmation.
- Frontend supports signup, login, logout, reset-email request and password update from a recovery session.
- Supabase client manages session persistence and refresh.
- Never use user-editable user_metadata for authorization. Display-name metadata is presentation-only.
- Consider MFA for household owners and privileged actions.

## Authorization
- Enable RLS on every exposed user-owned table.
- Policies use auth.uid() and database-derived ownership.
- Never rely on hidden UI controls or client-side filters.
- Service-role keys remain server-only.
- Household sharing is disabled until explicit membership and permission policies are implemented and tested.

## Privileged transaction endpoint
- Posted transaction and ledger tables remain SELECT-only for authenticated clients.
- public.post_financial_transaction is an intentional, narrowly scoped SECURITY DEFINER RPC: a multi-row journal operation must be atomic while clients must not have direct journal INSERT access.
- The function pins search_path = '', fully qualifies relations, derives identity from auth.uid(), validates owner/currency/archive status, validates category ownership/type, locks wallet rows deterministically and writes all ledger legs atomically.
- EXECUTE is revoked from PUBLIC and anon and granted only to authenticated.
- Supabase security advisor still warns because authenticated users can execute a SECURITY DEFINER function. This is a documented intentional exception, not a zero-warning security posture.
- Never add direct INSERT/UPDATE/DELETE policies to posted transactions or ledger entries.
- Future reversals must be compensating entries with their own authorization and audit tests.

## Secrets
- Commit only .env.example with empty placeholders.
- Ignore .env, .env.local, service keys, database URLs, signing keys and provider secrets.
- Rotate any credential accidentally committed; deleting a commit does not guarantee secret revocation.

## Data protection
- HTTPS in transit.
- Private receipt storage with signed URLs of short duration.
- Validate file MIME type, extension, size and content.
- Minimize PII in logs; never log passwords, access tokens, full receipts or bank credentials.
- Define retention, export and deletion policies before public launch.

## Financial integrity
- Use atomic database operations, idempotency keys and append-only ledger entries.
- Revoke direct mutation privileges on posted journal rows; expose narrow RPC operations.
- Audit security-sensitive changes.
- Monitor failed authentication, rate limits and anomalous write volume.

## Release checklist
- RLS enabled and negative tests pass for all tables.
- Storage policies prevent cross-user object access.
- No secrets in Git history or frontend build.
- Dependency audit and static analysis clean.
- Backups and restore procedure tested.
- Auth confirmation, recovery, MFA policy and rate limits configured.
- Threat model reviewed against OWASP Top 10.
