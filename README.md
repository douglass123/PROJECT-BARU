# UANG KAS

A privacy-first personal finance workspace. This repository starts as a greenfield MVP foundation; integrations are deliberately marked unconfigured until credentials and remote resources are supplied.

## Product principles
- The database is the source of truth for financial records.
- Monetary values are stored as integer minor units (IDR rupiah is stored as whole rupiah).
- No seeded or fabricated balances: a new account starts at zero.
- Transfers between a user's own wallets are not income or expense.
- AI suggestions never write financial records without explicit user confirmation.
- Every user-owned table is protected by Row Level Security (RLS).

## Stack
- React + TypeScript + Vite (PWA-ready web client)
- Supabase Auth, PostgreSQL, Storage and Edge Functions (remote project not yet provisioned)
- Zod for boundary validation; Vitest for unit tests

## Getting started
```bash
npm install
cp .env.example .env.local
npm run dev
```

The app can run without Supabase credentials in a clearly labelled local preview mode. No data is persisted in that mode.

## Environment
Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` after a Supabase project has been created. Never put a service-role key or provider API key in a `VITE_*` variable.

## Project status
- [x] Greenfield requirements and architecture baseline
- [x] Initial React/TypeScript application shell
- [x] Initial database migration with RLS
- [ ] Remote Supabase project and migration deployment
- [ ] Auth integration and server-side transaction RPC
- [ ] Wallet and transaction workflows
- [ ] Automated CI, E2E and security verification
- [ ] Production deployment

See [docs/](docs/) for requirements, architecture, security and release plans.