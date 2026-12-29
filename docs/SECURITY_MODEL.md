# Security Model (v0.1)

## Authentication
Use Supabase Auth. Require verified email before enabling sensitive sharing. Support session refresh, logout and account recovery. Consider MFA for household owners and privileged actions.

## Authorization
- Enable RLS on every exposed user-owned table.
- Policies use auth.uid() and database-derived ownership.
- Never rely on hidden UI controls or client-side filters.
- Service-role keys remain server-only.
- Household sharing is disabled until explicit membership and permission policies are implemented and tested.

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
