-- Phase 4: category integrity, safe budget rollups and starter categories.
create unique index if not exists categories_system_name_kind_uq
  on public.categories (lower(name), kind) where is_system;
create unique index if not exists categories_user_name_kind_uq
  on public.categories (user_id, lower(name), kind) where not is_system;

create or replace function public.validate_budget_category()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_kind text;
begin
  if new.category_id is null then
    return new;
  end if;

  select c.kind into v_kind
  from public.categories c
  where c.id = new.category_id
    and (c.is_system or c.user_id = new.user_id);

  if not found or v_kind <> 'expense' then
    raise exception 'Budget category must be an expense category owned by the user or a system category'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

drop trigger if exists budgets_validate_category on public.budgets;
create trigger budgets_validate_category
before insert or update of category_id, user_id
on public.budgets
for each row execute function public.validate_budget_category();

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
  and t.occurred_at::date >= b.starts_on
  and (b.ends_on is null or t.occurred_at::date <= b.ends_on)
group by b.id;

revoke all on public.budget_spending_summary from public, anon;
grant select on public.budget_spending_summary to authenticated;

insert into public.categories (user_id, name, kind, is_system)
select null, seed.name, seed.kind, true
from (values
  ('Gaji', 'income'),
  ('Freelance', 'income'),
  ('Bonus', 'income'),
  ('Hadiah', 'income'),
  ('Investasi', 'income'),
  ('Pemasukan lain', 'income'),
  ('Makanan', 'expense'),
  ('Transportasi', 'expense'),
  ('Belanja', 'expense'),
  ('Tagihan', 'expense'),
  ('Kesehatan', 'expense'),
  ('Pendidikan', 'expense'),
  ('Hiburan', 'expense'),
  ('Rumah tangga', 'expense'),
  ('Pengeluaran lain', 'expense')
) as seed(name, kind)
where not exists (
  select 1 from public.categories c
  where c.is_system and c.user_id is null
    and lower(c.name) = lower(seed.name) and c.kind = seed.kind
);
