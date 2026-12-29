-- Scalable cashflow rollup: aggregate by WIB calendar day, currency and kind.
-- SECURITY INVOKER ensures underlying transaction RLS applies to the caller.
create or replace view public.cashflow_daily_summary
with (security_invoker = true)
as
select
  t.user_id,
  (t.occurred_at at time zone 'Asia/Jakarta')::date as occurred_on,
  t.currency,
  t.kind,
  sum(t.amount_minor)::numeric as amount_minor,
  count(*)::bigint as transaction_count
from public.financial_transactions t
where t.kind in ('income','expense')
group by
  t.user_id,
  (t.occurred_at at time zone 'Asia/Jakarta')::date,
  t.currency,
  t.kind;

revoke all on public.cashflow_daily_summary from public, anon;
grant select on public.cashflow_daily_summary to authenticated;
notify pgrst, 'reload schema';
