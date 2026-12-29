# Deployment Runbook

## Target architecture
- Frontend: Vite static build hosted on Vercel.
- Backend: Supabase Auth, PostgreSQL and private Storage.
- Source of truth: GitHub repository `douglass123/PROJECT-BARU`.
- Development Supabase project: `uang-kas-dev` (`ypcrjsalrmffsgeandye`), Free plan, Singapore.
- Production Supabase must be a separate project. Do not point a public production deployment at the development database for real users or financial records.

## Hosting configuration
1. Connect the GitHub repository to Vercel and create a Vercel project.
2. Framework preset: Vite. Build command: `npm run build`. Output directory: `dist`. Install command: `npm install`.
3. Add the following Vercel project environment variables for Preview and Production:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
4. For initial internal preview only, these can point to the development Supabase project. Do not use development credentials or data for public/real users.
5. Configure the GitHub repository Actions secrets:
   - `VERCEL_TOKEN`
   - `VERCEL_ORG_ID`
   - `VERCEL_PROJECT_ID`
6. The CI workflow validates tests and build first. Pull requests deploy a Vercel Preview; pushes to `main` deploy Production. If Vercel secrets are absent, deployment is explicitly skipped.

## Supabase Auth configuration
1. In Supabase Authentication URL Configuration, set Site URL to the deployed application origin.
2. Add the Vercel production domain and preview URL patterns to Redirect URLs as appropriate.
3. Configure the email provider and verify signup confirmation and password recovery end-to-end.
4. For public production, provision a separate Supabase project in the intended region and apply reviewed migrations in order.
5. Confirm RLS, grants, private Storage policies, Security Advisor and database backups before real users are invited.

## Release gates before public financial use
- Confirm the deployed frontend uses the intended Supabase project and publishable key.
- Test signup, email confirmation, login, logout and password recovery.
- Test wallet, income, expense, transfer, reversal, budget, goal allocation, CSV and receipt upload with synthetic accounts.
- Complete concurrent idempotency and reversal tests using independent sessions.
- Verify cross-user isolation, storage isolation, rate limits and monitoring.
- Configure privacy notice, support contact, account deletion and incident response.
- Complete a backup restore drill and rollback rehearsal.

## Important limitations
- Vercel hosting publishes the frontend; it does not make the product a regulated bank, e-wallet, payment processor or custodian.
- The current Supabase project is development-only. A public production financial service requires a separate production backend and a security/release review.
- OCR, AI provider integration, family sharing, live FX, encrypted offline financial drafts and full browser E2E are not complete.
- Do not place service-role keys, database passwords, AI provider keys or other server secrets in any `VITE_*` variable or Git commit.

## Rollback
Application rollback uses the previous known-good Vercel deployment. Database rollback must use a reviewed forward-fix or a tested restore plan; do not blindly reverse destructive migrations.
