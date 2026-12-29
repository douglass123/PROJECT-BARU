-- UANG KAS reporting dates use the Indonesian WIB calendar by default.
create or replace view public.budget_spending_summary
with (security_invoker = true)
as
select
  b.id as budget_id,
  coalesce(sum(t.amount_minor), 0)::numeric as spent_minor
from public.budgets b
left join public.financial_transactions t
  on t.user_id = b.user_id
  and t.kind = 'expense'
  and t.currency = b.currency
  and (b.category_id is null or t.category_id = b.category_id)
  and (t.occurred_at at time zone 'Asia/Jakarta')::date >= b.starts_on
  and (b.ends_on is null or (t.occurred_at at time zone 'Asia/Jakarta')::date <= b.ends_on)
group by b.id;

revoke all on public.budget_spending_summary from public, anon;
grant select on public.budget_spending_summary to authenticated;
notify pgrst, 'reload schema';
