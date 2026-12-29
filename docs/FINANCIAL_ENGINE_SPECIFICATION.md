# Financial Engine Specification (v0.3)

## Supported operations
- Income: credits one wallet.
- Expense: debits one wallet.
- Transfer: debits source and credits destination, same owner and currency.
- Reversal: planned compensating entries; not exposed yet.

## RPC contract
Call `supabase.rpc("post_financial_transaction", {...})`:
- `p_kind`: `income`, `expense` or `transfer`.
- `p_amount_minor`: positive integer serialized as a decimal string.
- `p_currency`: IDR, JPY or USD.
- `p_source_wallet_id`: required for expense and transfer.
- `p_destination_wallet_id`: required for income and transfer.
- `p_category_id`: optional; if supplied, must belong to user or be a system category and match transaction kind.
- `p_description`: optional, maximum 500 characters.
- `p_occurred_at`: timestamp; keep stable across retries.
- `p_idempotency_key`: 8–128 characters; reuse for a retry of the same operation.

The RPC returns a transaction UUID. Same key + same payload returns the original UUID; same key + different payload raises a conflict.

## Invariants
1. Amount is a positive integer within BIGINT bounds.
2. MVP currencies are IDR, JPY and USD.
3. Wallet owner must equal authenticated user.
4. Source/destination wallets must belong to the same user and be active.
5. Transfer source and destination must differ and share currency.
6. Idempotency prevents duplicate journal entries and rejects mismatched payload reuse.
7. Clients have no direct mutation SQL privileges on posted transaction or ledger tables.
8. Corrections use compensating entries, not mutation of history.
9. Wallet balance = opening balance + sum(signed ledger entries).
10. All transaction legs commit or roll back atomically.

## Precision and ledger signs
- Use BigInt and integer minor units; serialize BIGINT values as strings at JSON boundaries.
- Income: positive entry on destination wallet.
- Expense: negative entry on source wallet.
- Transfer: equal-and-opposite entries on source and destination wallets.
- Transfers are not income or expenses in reports.

## Planning and reporting
- Categories are typed as income or expense. Shared system categories are read-only; users manage their own categories.
- Budgets may apply to one expense category or all expense categories, and have an explicit weekly, monthly or yearly date window.
- Budget spend is calculated from posted expense transactions in the same currency and date window. The rollup uses a `security_invoker` view and underlying RLS. The current default reporting calendar is Asia/Jakarta (WIB).
- Cashflow summaries are aggregated by WIB calendar day, currency and kind through a `security_invoker` view. This avoids deriving report totals from a capped transaction-history page. Never sum IDR, JPY and USD into one nominal total without an explicit FX rate and conversion timestamp. Transfers are excluded from income and expense.
- Savings goals currently store target amount, currency and optional target date only. Do not show progress until deposits/contributions can be reconciled to ledger entries.

## Failure handling
Validation failures do not partially write. Retries reuse the same idempotency key and payload. Unknown write outcomes must be reconciled before a fresh operation is submitted.
