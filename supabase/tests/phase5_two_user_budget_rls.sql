-- Integration check for budget/category isolation with two synthetic Auth users.
-- Run against development using a privileged SQL connection. All fixtures are rolled back.
begin;
insert into auth.users (
  id, aud, role, email, encrypted_password, raw_app_meta_data, raw_user_meta_data,
  created_at, updated_at, email_confirmed_at
) values
  ('11111111-1111-4111-8111-111111111111','authenticated','authenticated','phase5-owner-a@example.invalid','', '{}'::jsonb, '{"display_name":"Phase5 A"}'::jsonb, now(), now(), now()),
  ('22222222-2222-4222-8222-222222222222','authenticated','authenticated','phase5-owner-b@example.invalid','', '{}'::jsonb, '{"display_name":"Phase5 B"}'::jsonb, now(), now(), now());

insert into public.categories (user_id,name,kind,is_system) values
  ('11111111-1111-4111-8111-111111111111','Phase5 private A','expense',false),
  ('22222222-2222-4222-8222-222222222222','Phase5 private B','expense',false);

insert into public.budgets (user_id,category_id,name,amount_minor,currency,period,starts_on,ends_on) values
  ('11111111-1111-4111-8111-111111111111',(select id from public.categories where user_id='11111111-1111-4111-8111-111111111111' and name='Phase5 private A'),'Phase5 budget A',10000,'IDR','monthly','2026-12-01','2026-12-31'),
  ('22222222-2222-4222-8222-222222222222',(select id from public.categories where user_id='22222222-2222-4222-8222-222222222222' and name='Phase5 private B'),'Phase5 budget B',20000,'IDR','monthly','2026-12-01','2026-12-31');

set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-4111-8111-111111111111';
do $$
declare v_count integer;
begin
  select count(*) into v_count from public.budgets;
  if v_count <> 1 then raise exception 'RLS owner A expected 1 budget, got %', v_count; end if;
  select count(*) into v_count from public.budget_spending_summary;
  if v_count <> 1 then raise exception 'security-invoker view owner A expected 1 row, got %', v_count; end if;
  select count(*) into v_count from public.categories where user_id='22222222-2222-4222-8222-222222222222';
  if v_count <> 0 then raise exception 'owner A can see owner B private category'; end if;
  begin
    insert into public.budgets (user_id,name,amount_minor,currency,period,starts_on)
    values ('22222222-2222-4222-8222-222222222222','Forbidden cross-owner budget',1,'IDR','monthly','2026-12-01');
    raise exception 'owner A unexpectedly inserted a budget for owner B' using errcode='P0001';
  exception when sqlstate '42501' then null;
  end;
end;
$$;

set local request.jwt.claim.sub = '22222222-2222-4222-8222-222222222222';
do $$
declare v_count integer;
begin
  select count(*) into v_count from public.budgets;
  if v_count <> 1 then raise exception 'RLS owner B expected 1 budget, got %', v_count; end if;
  select count(*) into v_count from public.budget_spending_summary;
  if v_count <> 1 then raise exception 'security-invoker view owner B expected 1 row, got %', v_count; end if;
  select count(*) into v_count from public.categories where user_id='11111111-1111-4111-8111-111111111111';
  if v_count <> 0 then raise exception 'owner B can see owner A private category'; end if;
end;
$$;
rollback;
select 'phase5_two_user_budget_rls: PASS' as test_result;
