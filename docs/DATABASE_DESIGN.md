# Database Design (v0.1)

## Initial entities
- profiles: one row per auth.users identity.
- wallets: user-owned accounts, one currency per wallet.
- categories: user-owned or system-provided classification.
- financial_transactions: immutable business event metadata.
- ledger_entries: signed wallet deltas linked to a transaction.
- budgets and savings_goals: planning aggregates, not authoritative balances.

## Money representation
Use BIGINT integer minor units and ISO 4217 currency codes. For currencies with zero decimal places (e.g. IDR, JPY), the minor unit equals the whole currency unit. Conversion/formatting must be currency-aware and must not use binary floating point.

## Ledger model
Each transaction produces one or more signed ledger entries. For MVP:
- income: positive entry to destination wallet.
- expense: negative entry to source wallet.
- internal transfer: equal-and-opposite entries to two wallets of the same owner and currency.
A transfer must net to zero across participating wallets. Entries are append-only; corrections are reversal transactions.

## Security
Every user-owned row carries user_id and has RLS enabled. Policies compare user_id with auth.uid(). The client must not be trusted to provide an owner identity; database write functions derive it from auth.uid(). Private storage paths are namespaced by user ID.

## Indexes
Index user_id + created_at, wallet_id + occurred_at, and transaction id references. Add partial/compound indexes after query plans and production metrics justify them.

## Migration policy
- Migrations are ordered, reviewed and committed.
- Apply to local/test first; verify RLS and invariants; then apply to staging.
- Production changes require a backup/rollback plan.
- Never use a destructive reset against production.
