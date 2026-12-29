-- Trigger functions are invoked by PostgreSQL triggers, not by the browser API.
-- Remove default PUBLIC execution grants to keep the helper out of the client surface.
revoke all on function public.validate_budget_category() from public, anon, authenticated;
notify pgrst, 'reload schema';
