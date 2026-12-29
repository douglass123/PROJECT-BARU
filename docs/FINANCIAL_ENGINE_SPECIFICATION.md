# Financial Engine Specification (v0.2)

## Supported operations
- Income: credits one wallet.
- Expense: debits one wallet.
- Transfer: debits source and credits destination, same owner and currency.
- Reversal: planned compensating entries referencing original transaction; not yet exposed.

## Implemented RPC contract
Call `supabase.rpc("post_financial_transaction", {...})`:
- `p_kind`: `income`, `expense` or `transfer`.
- `p_amount_minor`: positive integer serialized as a decimal string.
- `p_currency`: IDR, JPY or USD.
- `p_source_wallet_id`: required for expense and transfer.
- `p_destination_wallet_id`: required for income and transfer.
- `p_category_id`: optional; if supplied, must belong to the user or be a system category and match the operation.
- `p_description`: optional, maximum 500 characters.
- `p_occurred_at`: timestamp; keep stable across retries.
- `p_idempotency_key`: 8–128 characters; reuse for a retry of the same operation.

The RPC returns the transaction UUID. Repeating the same key and same payload returns the original UUID; reusing the key with a different payload raises a conflict.

## Invariants
1. Amount is a positive integer within BIGINT bounds.
2. MVP currencies are IDR, JPY and USD.
3. Wallet owner must equal authenticated user.
4. Source/destination wallets must belong to the same user and be active.
5. Transfer source and destination must differ and share currency.
6. Repeated idempotency key for same user returns original result; mismatched payload is rejected.
7. Posted ledger entries cannot be updated or deleted by the client.
8. Corrections use compensating entries, not mutation of history.
9. Wallet balance = opening balance + sum(signed ledger entries).
10. All transaction legs commit or roll back atomically.

## Precision
Never use JavaScript Number for arbitrary monetary calculations. Parse decimal strings into integer minor units with BigInt. Serialize PostgreSQL BIGINT values as strings at JSON boundaries.

## Ledger signs
- Income: positive entry on destination wallet.
- Expense: negative entry on source wallet.
- Transfer: equal-and-opposite entries on source and destination wallets.
- Transfers are not income or expenses in reports.

## Failure handling
Validation failures do not partially write. Network retries reuse the same idempotency key and payload. Unknown write outcomes are reconciled by querying the key before retrying.
