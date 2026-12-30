# UANG KAS — Continuous Development Protocol

## Product boundary
UANG KAS remains one financial application and one financial ledger. Ranah Saham contributes engineering patterns only: indicator pipelines, anomaly scanning, explainable scores, historical comparisons, and testing discipline. Stock-market trading signals are not used to make personal-finance decisions.

## Automatic application logic
- Recompute metrics from the selected currency's daily cashflow series whenever the data or selected period changes.
- Keep IDR, JPY and USD isolated. Do not add native-currency amounts together.
- Calculate a transparent health index only when there is an income baseline.
- Calculate a simple net run-rate separately from a forecast model.
- Scan expense spikes against the preceding seven observations using a median/MAD threshold.
- Suppress anomaly alerts until a non-zero baseline exists. An alert is a review signal, never an automatic transaction correction.
- Never create, post, reverse, or transfer money automatically based on AI output.
- Receipt extraction may suggest fields; a user must review and confirm before the existing idempotent posting RPC is called.

## Development loop
1. Inspect existing contracts, schema, and relevant code before editing.
2. Implement one bounded change on a feature branch.
3. Add deterministic unit tests for normal, boundary, empty, and failure cases.
4. Run typecheck, unit tests, and production build.
5. Deploy only a Vercel Preview for inspection.
6. Review Supabase RLS, ownership, idempotency, and ledger invariants before any database change.
7. Stop on failed checks or uncertain write outcomes; do not retry financial writes blindly.
8. Promote to production only after explicit approval and a separate production-backend check.

## CI
`.github/workflows/quality-gates.yml` runs on pushes, pull requests, and manual dispatch. It is a validation workflow only: it does not deploy, mutate Supabase, merge pull requests, or modify financial records.

## Next engineering milestones
- P0: verify data contracts, currency isolation, and ledger-derived analytics.
- P1: anomaly scanner, alert explanations, and deterministic tests.
- P2: budget threshold signals and savings-goal pace analysis.
- P3: receipt OCR extraction/review workflow; no auto-posting.
- P4: FX quote ingestion with provider, timestamp, expiry, and explicit converted-value labels.
- P5: forecasting with backtesting, confidence ranges, and sparse-data fallbacks.
- P6: family wallet permissions, audit trail, and two-user RLS tests.
- P7: scheduled summaries and opt-in notifications.
- P8: accessibility, mobile QA, performance, and recovery testing.

Each milestone must be independently testable. A large roadmap is not permission to bypass release gates.
