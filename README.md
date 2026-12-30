# UANG KAS

A privacy-first personal finance workspace. The repository contains a greenfield MVP with an active Supabase Free development project. It is not yet a production financial service.

## Product principles
- PostgreSQL is the source of truth for financial records.
- Monetary values use integer minor units and BigInt; no floating-point math for posted amounts.
- New wallets start at zero; no seeded or fabricated balances.
- Transfers are not income or expenses.
- Journal records are append-only from client roles; corrections use compensating reversals.
- AI/OCR suggestions never post financial records without explicit user confirmation.
- Every user-owned table is protected by RLS and least-privilege grants.
- IDR, JPY and USD remain separate unless an explicit FX quote and timestamp are available.

## Stack
- React + TypeScript + Vite
- Supabase Auth, PostgreSQL and private Storage
- Vitest unit tests and GitHub Actions CI
- Installable PWA shell; private financial data is not cached offline

## Implemented capabilities
- Email/password Auth and recovery flow
- Wallets, income, expense and same-currency transfers
- Atomic, idempotent posting RPC and append-only ledger
- Transaction reversals with inverse ledger entries
- Categories, budgets, cashflow reports and CSV export
- Savings goal virtual-envelope allocations and progress
- Private receipt upload inbox (OCR is not yet connected)
- PWA manifest, icon and application-shell service worker

## Deployment
- Vercel configuration is included in `vercel.json` (SPA routing, security headers, and service-worker cache controls).
- `.github/workflows/deploy.yml` runs tests/build first, then deploys pull requests as Vercel Preview and `main` as Production when Vercel repository secrets are configured.
- Required GitHub Actions secrets: `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`.
- Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in the Vercel project environment settings for Preview and Production. Production deployment is blocked if it points to the development Supabase project.
- See [Deployment Runbook](docs/DEPLOYMENT_RUNBOOK.md) for the full setup and release gates.

## Development setup
```bash
npm install
cp .env.example .env.local
npm run dev
```

Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local. Never put a service-role/secret key or provider API key in a VITE_* variable.

Development Supabase project: uang-kas-dev (Free plan, Singapore). Do not reuse development credentials for production.

## Verification
- SQL integration scripts under supabase/tests/ are run against the development project with synthetic fixtures and rollback.
- Supabase Security Advisor currently returns zero lints.
- GitHub Actions runs unit tests and production build.
- Concurrency races, browser E2E, hosted Auth redirects and deployment are still release gates.

## Roadmap and project memory
See [docs/PROJECT_MEMORY_ARCHIVE.md](docs/PROJECT_MEMORY_ARCHIVE.md) for the consolidated project memory, decisions, architecture, implementation state and deployment handoff.
Also see [docs/ROADMAP_PHASES_5_14.md](docs/ROADMAP_PHASES_5_14.md), [implementation status](docs/IMPLEMENTATION_STATUS.md), [security model](docs/SECURITY_MODEL.md) and [financial engine specification](docs/FINANCIAL_ENGINE_SPECIFICATION.md).
