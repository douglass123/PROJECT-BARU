# Financial Engine Specification (v0.4)

## Supported journal operations
- Income: credits one wallet.
- Expense: debits one wallet.
- Transfer: debits source and credits destination, same owner and currency.
- Reversal: creates a compensating transaction and inverse ledger entries. The original transaction remains unchanged.

## Posting RPC
Call supabase.rpc("post_financial_transaction", {...}):
- p_kind: income, expense or transfer.
- p_amount_minor: positive integer serialized as a decimal string.
- p_currency: IDR, JPY or USD.
- p_source_wallet_id: required for expense and transfer.
- p_destination_wallet_id: required for income and transfer.
- p_category_id: optional; if supplied, must belong to user or be a system category and match transaction kind.
- p_description: optional, maximum 500 characters.
- p_occurred_at: timestamp; keep stable across retries.
- p_idempotency_key: 8–128 characters; reuse for a retry of the same operation.

The public RPC is a SECURITY INVOKER façade. The privileged implementation resides in the non-exposed private schema. The RPC returns a transaction UUID. Same key + same payload returns the original UUID; same key + different payload raises a conflict.

## Reversal RPC
Call supabase.rpc("reverse_financial_transaction", {...}):
- p_original_transaction_id: owned original income, expense or transfer.
- p_reason: optional explanation, maximum 500 characters.
- p_idempotency_key: unique retry key.

Rules:
- One original transaction can have at most one reversal.
- The original row and original ledger entries are never updated or deleted.
- Reversal copies each original ledger leg with the opposite sign.
- Transfer reversals invert both sides.
- Ownership is checked inside the private function; client-side checks are not trusted.
- A repeated key and payload returns the same reversal UUID.

## Savings goal allocation RPC
Call supabase.rpc("allocate_savings_goal", {...}):
- p_goal_id and p_wallet_id must belong to the authenticated user.
- p_kind is contribution or release.
- p_amount_minor must be positive.
- p_idempotency_key is unique per user.

Semantics:
- Contributions and releases are append-only virtual-envelope entries.
- Contribution earmarks part of the wallet's available balance; it does not move money between bank accounts or change the wallet's ledger balance.
- Available-to-allocate = wallet ledger balance minus existing earmarks for that wallet.
- A contribution cannot exceed available-to-allocate.
- A release cannot exceed the selected goal's saved balance.
- Goal and wallet currencies must match.
- Progress is the sum of signed allocation entries, not a client-entered counter.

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
10. All journal legs commit or roll back atomically.
11. Native-currency balances are never summed across IDR, JPY and USD.
12. Receipt OCR or AI suggestions never post a transaction without explicit confirmation.

## Precision and ledger signs
- Use BigInt and integer minor units; serialize BIGINT values as strings at JSON boundaries.
- IDR and JPY use zero fractional minor digits; USD uses two.
- Income: positive entry on destination wallet.
- Expense: negative entry on source wallet.
- Transfer: equal-and-opposite entries on source and destination wallets.
- Reversal: inverse of every original ledger entry.
- Transfers and reversals are excluded from income/expense cashflow totals.

## Planning and reporting
- Categories are typed as income or expense. Shared system categories are read-only; users manage their own categories.
- Budgets may apply to one expense category or all expense categories, and have an explicit weekly, monthly or yearly date window.
- Budget spend is calculated from posted expense transactions in the same currency and date window through a security-invoker view.
- Cashflow summaries are aggregated by WIB calendar day, currency and kind through a security-invoker view.
- CSV export pages through all transactions in the selected date range and filters. Amounts remain integer minor units with an explicit currency column.
- Savings goal progress is based on append-only virtual allocation entries.

## Receipts
- Receipt files are stored in a private bucket and linked to metadata owned by one user.
- Upload alone does not create a transaction.
- OCR extraction, review/correction and explicit transaction confirmation are pending.
- When implemented, confirmed receipt data must use the existing posting RPC and a fresh idempotency key.

## FX policy
- No live FX provider is configured.
- Future FX quotes must store provider, base/quote currency, high-precision rate, fetched_at and expiry.
- Converted values are estimates and must be displayed separately from native-currency balances.
- Cross-currency transfers require explicit quote IDs, rounding rules and two balanced currency legs; historical entries are never silently revalued.

## Failure handling
Validation failures do not partially write. Retries reuse the same idempotency key and payload. Unknown write outcomes must be reconciled before a fresh operation is submitted.
