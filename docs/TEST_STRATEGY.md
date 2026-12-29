# Test Strategy (v0.1)

## Unit
- Currency parsing/formatting and integer precision.
- Income/expense/transfer calculations.
- Idempotency key validation.
- Budget and savings progress calculations.
- Schema validation for all external input.

## Integration
- Migration applies to clean PostgreSQL.
- Atomic transaction creation and rollback.
- Transfer currency/ownership validation.
- Append-only ledger protections.
- Authenticated and anonymous RLS behavior.

## Security
Create at least two test users and prove user A cannot select, insert, update or delete user B's rows. Test storage object isolation and RPC privilege boundaries. Test expired/invalid JWTs.

## E2E
- Sign up, confirm, sign in, recover password and sign out.
- Create wallet; create income and expense; transfer between wallets.
- Verify dashboard totals reconcile with ledger.
- Test mobile viewport, keyboard-only use and reduced motion.

## Quality gates
No release based solely on a successful build. Record command, environment, date, test count and known gaps. Production readiness requires all P0 security and financial invariants to pass.
