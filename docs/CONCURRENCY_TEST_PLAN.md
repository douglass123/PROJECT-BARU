# Concurrency Test Plan — UANG KAS

Status: **prepared; not yet executed against two independent database sessions**.

This runbook closes the gap between sequential integration tests and real concurrent writes. Run only against the Free development project with synthetic accounts and disposable wallets. Never run against production data.

## Safety and prerequisites

- Use two independent SQL sessions/connections (Session A and Session B). Two tabs sharing one transaction/connection are not sufficient.
- Use a dedicated synthetic authenticated user and disposable wallets in the same currency.
- Set the JWT subject independently in each session. Do not paste service-role keys, database passwords, or access tokens into the repository or chat.
- Keep each test invocation in autocommit mode unless a scenario explicitly says otherwise. A long-lived outer transaction can hide lock and commit behavior.
- Record both returned transaction IDs, SQLSTATEs, timestamps, and final row counts.
- Reset fixtures only after both sessions have completed.

## Session identity setup

Run in each session, replacing the subject with the same synthetic user's UUID:

```sql
set role authenticated;
select set_config('request.jwt.claim.sub', '<SYNTHETIC_USER_UUID>', false);
```

Use two disposable IDR wallets owned by that user. Confirm both are active and have sufficient balance for the test. The examples below use placeholder wallet UUIDs.

## Test A — same idempotency key, identical payload

1. In Session A, call `public.post_financial_transaction` with an income of 10,000 IDR, destination wallet `<WALLET_A>`, and key `concurrency-same-payload-001`.
2. At nearly the same time, call the exact same function arguments in Session B.
3. Both calls should resolve to the same transaction UUID; only one financial transaction and one set of ledger rows should exist.

Example call (execute concurrently in both sessions):

```sql
select public.post_financial_transaction(
  'income', 10000, 'IDR', null, '<WALLET_A>'::uuid,
  null, 'concurrency identical payload', now(),
  'concurrency-same-payload-001'
);
```

Assertions after both calls finish:

```sql
select count(*) as transaction_count
from public.financial_transactions
where idempotency_key = 'concurrency-same-payload-001';

select count(*) as ledger_row_count
from public.ledger_entries le
join public.financial_transactions ft on ft.id = le.transaction_id
where ft.idempotency_key = 'concurrency-same-payload-001';
```

Expected: one transaction, one ledger row for income, and the same returned UUID from both sessions.

## Test B — same idempotency key, different payload

1. Run an income of 11,000 IDR with key `concurrency-payload-conflict-001` in Session A.
2. Concurrently run an income of 12,000 IDR with the same key and otherwise equivalent arguments in Session B.
3. Exactly one payload may win. The other request must fail as an idempotency conflict; it must not create a second transaction or ledger mutation.

Expected: one transaction row, one ledger row, and one rejected call. Capture the actual SQLSTATE and message; do not normalize a different failure into a pass.

## Test C — different keys, same wallet, simultaneous writes

1. Start an income of 2,000 IDR with key `concurrency-independent-001` in Session A.
2. At nearly the same time, start an income of 3,000 IDR with key `concurrency-independent-002` in Session B.
3. Verify both transactions commit and the wallet ledger increases by exactly 5,000 minor units.

Expected: two transactions, two ledger rows, and a net ledger delta of +5,000. This test checks that row locking does not unnecessarily serialize away valid independent operations or lose a write.

## Test D — simultaneous reversals of one original transaction

1. Create and commit one disposable income transaction; save its UUID as `<ORIGINAL_TRANSACTION_UUID>`.
2. In Session A call `public.reverse_financial_transaction` with reason `concurrent correction A` and key `concurrency-reversal-A-001`.
3. Concurrently in Session B reverse the same original transaction with reason `concurrent correction B` and key `concurrency-reversal-B-001`.
4. Exactly one reversal should commit. The unique one-reversal-per-original constraint must reject the other attempt.

Expected: one reversal transaction referencing the original, one inverse ledger row, and a restored wallet balance. Record which session won and the rejected SQLSTATE.

## Test E — replay the winning reversal key

After Test D, replay the winning session's exact reason and idempotency key.

Expected: the original reversal UUID is returned; no additional reversal or ledger row is created. Reusing the winning key with a different reason must be rejected as a payload mismatch.

## Evidence checklist

- [ ] Test A: both sessions returned identical UUID; one transaction and one ledger row.
- [ ] Test B: one winner, one payload conflict; one transaction and one ledger row.
- [ ] Test C: both independent writes committed; exact +5,000 minor-unit delta.
- [ ] Test D: one reversal winner; one-reversal constraint rejected the other session.
- [ ] Test E: replay returned the existing reversal UUID without duplicate rows.
- [ ] Capture database version, test date, SQLSTATEs, and final counts.
- [ ] Run the existing Phase 5 and Phase 6 integration tests after the concurrency run.

## Interpretation

A test is **not passed** merely because the SQL statements were executed sequentially. Tests A–D require genuinely overlapping calls from independent sessions. If the database client cannot launch concurrent requests, use two SQL editor sessions or two independent `psql` connections and retain the outputs as evidence.

Do not weaken unique constraints or remove wallet locks to make a test pass. If a race fails, inspect the function's lock ordering, unique-conflict handling, and transaction boundaries before changing implementation.
