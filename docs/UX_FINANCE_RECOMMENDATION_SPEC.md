# UANG KAS — UX and Three-Priority Allocation Specification

Updated: 2026-12-29

## Product direction

UANG KAS is a private, multi-currency personal-finance workspace. The interface should feel like a premium tactical finance terminal: clear hierarchy, deliberate motion, high information density without clutter, and strong visual feedback. The visual reference is a restrained interpretation of competitive-game HUDs and trading terminals, not a clone of any specific game, brokerage, or Pinterest design.

### Visual system

- Canvas: near-black graphite (#0B0F14); raised panels (#141A22); borders (#293340).
- Primary action: signal lime (#B7F34A); warning/action accent: warm orange-red (#FF6848); negative: coral (#FF6D78); tertiary chart: cool blue (#7FA7FF).
- Display type: Rajdhani; body: Space Grotesk; data: IBM Plex Mono.
- Use sharp geometry, thin separators, restrained grid texture, compact labels, tabular numeric alignment and high contrast.
- Avoid glassmorphism, excessive gradients, decorative blur, and over-rounded cards.
- Motion is purposeful: short transitions, loading skeletons, progress feedback, and reduced-motion support.
- Mobile uses a bottom navigation bar, single-column cards, touch targets at least 44px, and no horizontal overflow.

## Current frontend implementation

- Existing screens: authentication, overview, wallets, transaction composer, planning, cashflow report, receipt inbox and transaction history.
- Existing data model remains authoritative. Balances are derived from opening balance plus signed ledger entries.
- Current UI refresh introduces a tactical dark theme and a transparent three-priority allocation panel.
- The panel is a deterministic budgeting illustration, not an AI-generated recommendation. It reads income from the selected reporting period and computes each currency independently.

## Three-priority allocation framework

The first UI iteration uses an adjustable-by-design 50 / 20 / 30 starting framework:

| Priority | Share | Purpose |
|---|---:|---|
| Primer | 50% | Essential needs and committed obligations |
| Sekunder | 20% | Emergency buffer, savings goals and debt reduction |
| Tersier | 30% | Flexible / discretionary spending |

This is a product starting point, not a universal rule. It must be editable per user and eventually configurable per household. The percentages must sum to 100; invalid configurations are rejected. Users can pause or hide guidance.

### Calculation rules

1. Use only posted, non-reversed income in the selected period.
2. Keep IDR, JPY and USD in separate calculations. Never sum currencies without an explicit FX quote and conversion snapshot.
3. Calculate integer minor units only. Use deterministic remainder allocation so the three buckets sum exactly to the income total.
4. Do not treat transfers, reversals, virtual savings allocations or unposted receipts as income.
5. Do not claim a bucket is funded merely because a recommendation was displayed. Actual funding requires a separate confirmed allocation or transaction.
6. When income is zero or missing, show a zero / no-data state, not an invented estimate.
7. Label the source period and disclose the calculation method.

## Future AI recommendation experience

AI must explain and rank suggestions, never become the financial source of truth.

### Evidence hierarchy

1. The user's own posted transactions, budgets, wallet balances and goal allocation ledger.
2. User-confirmed recurring obligations and preferences.
3. Deterministic financial calculations and explicit scenario assumptions.
4. External financial education and regulatory guidance from named, dated, reputable sources.
5. AI-generated interpretation, clearly labelled as a hypothesis with uncertainty.

Do not present an unnamed "world finance expert consensus". Each external recommendation needs a named source, publication date, jurisdiction, relevant passage or summary, and a note when guidance conflicts or is not applicable to the user's situation.

### Required AI safeguards

- Server-side provider adapter only; no provider secret in browser code or VITE_ variables.
- Per-user authorization before retrieving financial context; minimize fields sent to the model.
- Explicit opt-in before sending personal finance data to an external provider.
- Structured response schema: recommendation, rationale, evidence references, assumptions, confidence/uncertainty, data period, and user action.
- Validate model output; never execute model SQL or tool instructions.
- Suggestions cannot create, edit, transfer, reverse or allocate money without explicit user confirmation.
- Never recommend specific investments or trading actions in the budgeting assistant.
- Provide dismiss, correct, explain and feedback controls.
- Store minimal recommendation metadata; define retention and deletion before enabling provider calls.

## UX acceptance criteria

- User can identify current balance, selected currency, reporting period and loading/error state immediately.
- Transaction actions clearly distinguish income, expense and transfer.
- Destructive actions use an accessible confirmation dialog with a clear consequence.
- Forms preserve entered data on recoverable errors.
- Keyboard focus is visible and labels are programmatically associated.
- Charts and progress bars have text equivalents.
- At 360px, 390px, 768px and 1440px there is no unintended horizontal scroll.
- All motion respects prefers-reduced-motion.
