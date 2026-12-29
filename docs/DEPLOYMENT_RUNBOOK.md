# Deployment Runbook (v0.1)

## Current prerequisite status
- GitHub repository is connected and writable.
- Supabase organization is connected, but no Supabase project currently exists.
- Hosting provider and production domain are not configured.
- Android SDK / native packaging environment is not verified.

## Local web app
1. Install Node.js LTS and npm.
2. Run npm install.
3. Copy .env.example to .env.local.
4. Add Supabase URL and publishable/anon key only after a project exists.
5. Run npm run dev and npm run build.

## Supabase provisioning
1. Create a dedicated development project and securely record its database password.
2. Set project region based on expected users and data residency requirements.
3. Configure Auth redirect URLs and email confirmation.
4. Apply migrations to development first.
5. Verify every exposed table has RLS and expected policies.
6. Generate typed database definitions and run integration/security tests.
7. Repeat with separate staging and production projects.

## Release
- Protect main branch; require review and CI.
- Deploy preview for pull requests.
- Deploy production only from approved main commits.
- Store secrets in provider secret manager, not Git.
- Verify health, auth, database policies, logs and rollback procedure.

## Rollback
Application rollback uses the previous known-good deployment. Database rollback must use a reviewed forward-fix or a tested restore plan; do not blindly reverse destructive migrations.
