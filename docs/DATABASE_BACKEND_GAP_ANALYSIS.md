# UANG KAS — Backend and Database Gap Analysis

Updated: 2026-12-29

## Verified development database snapshot

Project: uang-kas-dev (Singapore, PostgreSQL 17.12), status ACTIVE_HEALTHY.

The live schema currently exposes nine public tables with RLS enabled:
- profiles
- wallets
- categories
- financial_transactions
- ledger_entries
- budgets
- savings_goals
- savings_goal_allocation_entries
- receipt_documents

The inspected project currently has zero user rows in the financial tables and 15 shared system categories. No Edge Functions are deployed yet. The database advisor returned eight informational unused-index findings; these are not security failures and should not be removed without workload evidence.

## Existing invariants to preserve

- Integer minor-unit amounts; never use floating point for money.
- Ledger entries are append-only from client roles.
- Posted transactions are created through validated RPCs.
- Wallet ownership and currency are checked server-side.
- Reversal is a compensating transaction; original history remains.
- Savings goal allocations are virtual envelopes and do not move bank funds.
- RLS and least-privilege grants are both required.
- Receipt Storage is private; receipt ownership is validated.
- No private financial API, Storage object or Auth response is cached by the service worker.

## Backend gaps before broader feature development

### P0 — reliability and operations
- Execute the existing concurrency runbook using two independent database sessions and retain SQLSTATE/result evidence.
- Add browser E2E for signup, confirmation, login, recovery, wallet creation, transaction posting, reversal and sign-out.
- Test session expiry, refresh and cross-user access from the browser.
- Add migration replay against a disposable database and a restore drill.
- Add server-side rate limits and structured, redacted error reporting.

### P1 — financial planning
- Add per-user allocation preferences with validated integer basis points (sum exactly 10,000).
- Keep recommendation snapshots separate from ledger records.
- Record calculation version, reporting window, input totals, currency, and source references.
- Do not create any automatic transfer or transaction from a recommendation.
- Add recurring transaction definitions only after idempotent scheduler execution and missed-run recovery are designed.

### P1 — receipt OCR
- Add a server-side OCR Edge Function with MIME verification, file-size enforcement and timeouts.
- Persist extraction candidates and confidence per field, not as trusted transaction values.
- Add human review state transitions: uploaded → extracted → reviewed → posted / rejected.
- Require user confirmation before calling the financial posting RPC.
- Ensure retries are idempotent and temporary provider failures do not duplicate receipts or transactions.

### P2 — Family Finance
- Introduce household membership, invitations, explicit resource grants and an audit trail.
- Model access per wallet / goal / resource; joining a household must not expose all personal records.
- Roles are not sufficient alone: every query must enforce household membership and resource-level permission.
- Revocation must take effect for subsequent requests and Realtime subscriptions.
- Never use user-editable user_metadata as an authorization claim.

### P2 — AI Finance Assistant
- Add an explicit consent record and a server-side provider adapter.
- Only send the minimum authorized aggregates needed for the user's question.
- Validate model output against a strict schema.
- Store evidence URLs, publisher, publication date and jurisdiction for external finance sources.
- Keep provider keys in Edge Function secrets, never in frontend environment variables.
- AI may explain or suggest; only the user can confirm a financial mutation.

### P2 — FX intelligence
- Store immutable quote snapshots: base, quote, rate, provider, fetched_at, expires_at and precision.
- Label indicative rates and stale quotes; do not imply execution guarantees.
- Conversion between wallet currencies must create explicit paired ledger entries with a recorded quote and fees.
- Do not silently revalue historical transactions when rates change.

### P3 — production readiness
- Separate development and production projects.
- Configure Auth redirect allowlists and verified email delivery.
- Configure backup retention and test restoration.
- Add CSP/security headers, monitoring, alerting, privacy notice, export and account deletion workflow.
- Run dependency and accessibility audits; pin dependencies and commit a lockfile.
- Verify deployment, custom domain, HTTPS and rollback path.

## Proposed future data boundaries

Do not combine these concerns into the financial ledger:
- allocation_preferences: user-owned configuration, integer basis points and version.
- recommendation_runs: immutable, user-owned calculation metadata and status.
- recommendation_items: typed suggestions linked to a run, not directly to ledger rows.
- ai_consents: explicit provider/data-scope consent with revocation timestamps.
- households / household_memberships / resource_grants: separate authorization domain.
- fx_quote_snapshots: immutable external market-data observations.

Every new exposed table must have RLS enabled, explicit grants, owner / membership policies, negative tests and generated TypeScript types before frontend use. Private provider orchestration belongs in Edge Functions or a non-exposed schema.

## Current release decision

The project is still a development build. The current UI enhancement and allocation illustration do not imply that concurrency, OCR, AI, family sharing, FX conversion, offline writes or production deployment are complete.

## Supabase platform compatibility note

The frontend already prefers `VITE_SUPABASE_PUBLISHABLE_KEY` and retains `VITE_SUPABASE_ANON_KEY` only as a compatibility fallback. Supabase's December 2026 migration guidance says legacy `anon` and `service_role` keys are being deprecated in early 2027. Keep the publishable key in the browser and move any future secret key only to server-side Edge Function secrets. Never put a secret key in a `VITE_*` variable or the frontend bundle.

The project is on PostgreSQL 17.12 and is ACTIVE_HEALTHY. The live migration history contains the 16 schema migrations through the receipt ownership guard. The current app does not yet deploy any Edge Functions, so OCR and AI server-side orchestration remain unimplemented.
