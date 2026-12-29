# Security Model (v0.4)

## Authentication
- Supabase Auth email/password; hosted environments should require email confirmation.
- Frontend supports signup, login, logout, reset-email request and password update from a recovery session.
- Supabase client manages session persistence and refresh.
- User-editable user_metadata is presentation-only and never used for authorization.
- Consider MFA for household owners and privileged actions.
- Hosted Auth redirect allowlist and email delivery are still pending verification.

## Authorization
- RLS is enabled on every exposed user-owned table.
- Policies use auth.uid() and database-derived ownership.
- Hidden UI controls and client-side filters are not security boundaries.
- Service-role / secret keys remain server-only.
- Household sharing is disabled; no shared-data access is active.
- Table grants and RLS are treated as separate authorization layers.
- anon privileges are revoked from all private UANG KAS user-data tables.
- authenticated receives only the operations required by the frontend. Posted transaction and ledger tables are SELECT-only.
- budget_spending_summary, cashflow_daily_summary and savings_goal_balances are security_invoker=true views; underlying table RLS applies. Views are SELECT-only for authenticated and unavailable to anon.

## Privileged database functions
- Private journal functions live in the non-exposed private schema.
- Public PostgREST endpoints are SECURITY INVOKER façades. They delegate to narrowly scoped private SECURITY DEFINER functions.
- Private functions pin search_path to an empty string, fully qualify relations, derive identity from auth.uid(), validate ownership and operation shape, and grant EXECUTE only to authenticated.
- The posting RPC validates wallet owner, currency, archive state, category type and ownership; locks wallets deterministically; and writes transaction plus ledger legs atomically.
- The reversal RPC locks the original transaction, enforces one reversal per original, and writes inverse ledger entries without changing the original.
- The savings allocation RPC locks the wallet and goal, validates currency and available balance, and writes append-only allocation entries.
- Supabase Security Advisor returned zero lints after the privileged functions were moved to the private schema.
- Do not expose the private schema through PostgREST or grant EXECUTE to PUBLIC/anon.
- Never add direct journal-table mutation grants or write policies.

## Storage
- Receipt bucket is private, 5 MB max and restricted to JPEG, PNG, WEBP and PDF.
- Upload paths start with the authenticated user's UUID; Storage RLS checks the folder and owner_id.
- Users can read and delete only their own receipt objects.
- Receipt metadata is separately protected by user-scoped RLS. A database trigger validates that any linked posted transaction belongs to the same receipt owner.
- Receipt files are never cached by the PWA service worker.
- OCR provider integration is not active. Do not send receipt images to a third-party model without provider/retention review and user-facing disclosure.

## Secrets
- Commit only .env.example with empty placeholders.
- Ignore .env, .env.local, service keys, database URLs, signing keys and provider secrets.
- Rotate any credential accidentally committed; deleting a commit does not guarantee secret revocation.

## Data protection
- HTTPS in transit.
- Use short-lived signed URLs only when a receipt preview is required.
- Minimize PII in logs; never log passwords, access tokens, full receipts or bank credentials.
- Define retention, export and deletion policies before public launch.
- PWA caches only the public application shell and static assets; never cache authenticated data.

## Financial integrity
- Use atomic database operations, idempotency keys and append-only ledger entries.
- Posted transaction and ledger rows are immutable from client roles.
- Reversals are compensating entries and cannot be used to alter original history.
- Savings allocations are separate append-only virtual earmarks and do not alter wallet ledger balances.
- AI and OCR may propose data only; posting requires explicit user confirmation.

## Release checklist
- RLS and least-privilege grants verified; negative tests pass.
- Storage policies prevent cross-user object access.
- No secrets in Git history or frontend build.
- Dependency audit and static analysis clean.
- Backups and restore procedure tested.
- Auth confirmation, recovery, MFA policy and rate limits configured.
- Threat model reviewed against OWASP Top 10.
- Concurrent-write and browser E2E suites pass before production.
