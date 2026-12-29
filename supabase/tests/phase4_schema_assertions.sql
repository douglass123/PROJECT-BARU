-- Run against the UANG KAS development database with a privileged SQL connection.
-- These assertions are safe for an existing database and do not mutate financial data.
do $$
declare
  v_count integer;
  v_options text[];
begin
  select count(*) into v_count from public.categories where is_system = true and user_id is null;
  if v_count <> 15 then
    raise exception 'Expected 15 seeded system categories, found %', v_count;
  end if;

  if not has_table_privilege('authenticated', 'public.budget_spending_summary', 'select') then
    raise exception 'authenticated must be able to read the budget summary view';
  end if;
  if has_table_privilege('anon', 'public.budget_spending_summary', 'select') then
    raise exception 'anon must not be able to read the budget summary view';
  end if;

  if has_function_privilege('anon', 'public.validate_budget_category()', 'execute')
     or has_function_privilege('authenticated', 'public.validate_budget_category()', 'execute') then
    raise exception 'budget trigger helper must not be executable by client roles';
  end if;

  if not exists (
    select 1 from pg_trigger
    where tgrelid = 'public.budgets'::regclass
      and tgname = 'budgets_validate_category'
      and not tgisinternal
  ) then
    raise exception 'budget category integrity trigger is missing';
  end if;

  select reloptions into v_options
  from pg_class where oid = 'public.budget_spending_summary'::regclass;
  if not coalesce(v_options @> array['security_invoker=true'], false) then
    raise exception 'budget summary view must use security_invoker=true';
  end if;

  if not has_table_privilege('authenticated', 'public.cashflow_daily_summary', 'select') then
    raise exception 'authenticated must be able to read the cashflow summary view';
  end if;
  if has_table_privilege('anon', 'public.cashflow_daily_summary', 'select') then
    raise exception 'anon must not be able to read the cashflow summary view';
  end if;
  select reloptions into v_options
  from pg_class where oid = 'public.cashflow_daily_summary'::regclass;
  if not coalesce(v_options @> array['security_invoker=true'], false) then
    raise exception 'cashflow summary view must use security_invoker=true';
  end if;

  if not (
    select relrowsecurity from pg_class where oid = 'public.budgets'::regclass
  ) then
    raise exception 'budgets RLS must remain enabled';
  end if;
  if not (
    select relrowsecurity from pg_class where oid = 'public.financial_transactions'::regclass
  ) then
    raise exception 'financial_transactions RLS must remain enabled';
  end if;
end;
$$;

select 'phase4_schema_assertions: PASS' as test_result;
