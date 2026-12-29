# Financial Engine Specification (v0.1)

## Supported operations
- Income: credits one wallet.
- Expense: debits one wallet.
- Transfer: debits source and credits destination, same owner and currency.
- Reversal: compensating entries referencing the original transaction.

## Invariants
1. Amount must be a positive integer within BIGINT bounds.
2. Currency is an uppercase ISO 4217 code.
3. Wallet owner must equal authenticated user.
4. Source/destination wallets must belong to the same user.
5. Transfer source and destination must differ and share currency.
6. Repeated idempotency key for the same user returns the original result or a conflict; it never duplicates entries.
7. Posted ledger entries cannot be updated or deleted by the client.
8. A correction is a new reversal/adjustment, not mutation of history.
9. Available balance is derived from ledger entries; cached balances, if introduced, are rebuildable.
10. All legs of a transaction commit or roll back atomically.

## Precision
Do not use JavaScript Number for arbitrary monetary calculations. Parse validated decimal strings into integer minor units using BigInt or a decimal library. Serialize BIGINT values as strings at JSON boundaries when needed.

## Reconciliation
For each wallet, balance = opening balance + sum(signed ledger entries). Transfers must conserve value across the two wallets. Reports must clearly separate income, expenses and transfers.

## Failure handling
Validation failures are actionable and do not partially write. Network retries reuse the same idempotency key. Unknown write outcome is reconciled by querying that key before retrying.
