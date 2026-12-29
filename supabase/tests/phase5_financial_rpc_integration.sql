-- Financial RPC integration test with synthetic users and wallets.
-- Run against development using a privileged SQL connection. All fixtures are rolled back.
begin;
insert into auth.users (
  id, aud, role, email, encrypted_password, raw_app_meta_data, raw_user_meta_data,
  created_at, updated_at, email_confirmed_at
) values
  ('33333333-3333-4333-8333-333333333333','authenticated','authenticated','phase5-ledger-a@example.invalid','', '{}'::jsonb, '{}'::jsonb, now(), now(), now()),
  ('44444444-4444-4444-8444-444444444444','authenticated','authenticated','phase5-ledger-b@example.invalid','', '{}'::jsonb, '{}'::jsonb, now(), now(), now());

insert into public.budgets (user_id,category_id,name,amount_minor,currency,period,starts_on,ends_on)
select '33333333-3333-4333-8333-333333333333',id,'Phase5 food budget',3000,'IDR','monthly','2026-12-01','2026-12-31'
from public.categories where is_system and name='Makanan' and kind='expense' limit 1;

insert into public.wallets (id,user_id,name,currency,opening_balance_minor)
values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','33333333-3333-4333-8333-333333333333','Phase5 A wallet','IDR',0),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','33333333-3333-4333-8333-333333333333','Phase5 B wallet','IDR',0),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc','44444444-4444-4444-8444-444444444444','Other owner wallet','IDR',0);

set local role authenticated;
set local request.jwt.claim.sub = '33333333-3333-4333-8333-333333333333';

do $$
declare
  v_at timestamptz := '2026-12-29 12:00:00+00';
  v_income uuid;
  v_replay uuid;
  v_transfer uuid;
  v_expense uuid;
  v_category uuid;
  v_count integer;
  v_sum numeric;
  v_balance_a numeric;
  v_balance_b numeric;
  v_report_income numeric;
  v_report_expense numeric;
  v_budget_spend numeric;
begin
  select id into v_category from public.categories where is_system and name='Makanan' and kind='expense' limit 1;
  v_income := public.post_financial_transaction('income',5000,'IDR',null,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',null,'test income',v_at,'phase5-income-key-0001');
  v_replay := public.post_financial_transaction('income',5000,'IDR',null,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',null,'test income',v_at,'phase5-income-key-0001');
  if v_income <> v_replay then raise exception 'Idempotent replay did not return original transaction'; end if;
  select count(*) into v_count from public.ledger_entries where transaction_id=v_income;
  if v_count <> 1 then raise exception 'Income replay created duplicate ledger rows'; end if;

  begin
    perform public.post_financial_transaction('income',6000,'IDR',null,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',null,'different payload',v_at,'phase5-income-key-0001');
    raise exception 'Idempotency key unexpectedly accepted a different payload' using errcode='P0001';
  exception when sqlstate '23505' then null;
  end;
  select count(*) into v_count from public.financial_transactions where idempotency_key='phase5-income-key-0001';
  if v_count <> 1 then raise exception 'Idempotency conflict created a duplicate transaction'; end if;

  v_transfer := public.post_financial_transaction('transfer',1000,'IDR','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',null,'test transfer',v_at,'phase5-transfer-key-0001');
  select count(*),coalesce(sum(signed_amount_minor),0) into v_count,v_sum from public.ledger_entries where transaction_id=v_transfer;
  if v_count <> 2 or v_sum <> 0 then raise exception 'Transfer legs are not equal and opposite'; end if;

  v_expense := public.post_financial_transaction('expense',500,'IDR','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',null,v_category,'test expense',v_at,'phase5-expense-key-0001');
  select coalesce(sum(signed_amount_minor),0) into v_balance_a from public.ledger_entries where wallet_id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  select coalesce(sum(signed_amount_minor),0) into v_balance_b from public.ledger_entries where wallet_id='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  if v_balance_a <> 3500 or v_balance_b <> 1000 then raise exception 'Unexpected wallet balances after income, transfer and expense'; end if;

  select sum(amount_minor) into v_report_income from public.cashflow_daily_summary where currency='IDR' and kind='income';
  select sum(amount_minor) into v_report_expense from public.cashflow_daily_summary where currency='IDR' and kind='expense';
  if v_report_income <> 5000 or v_report_expense <> 500 then raise exception 'Cashflow summary does not match posted income and expense'; end if;
  select spent_minor into v_budget_spend from public.budget_spending_summary limit 1;
  if v_budget_spend <> 500 then raise exception 'Budget rollup expected 500 minor units, got %',v_budget_spend; end if;

  begin
    perform public.post_financial_transaction('expense',100,'IDR','cccccccc-cccc-4ccc-8ccc-cccccccccccc',null,null,'cross owner',v_at,'phase5-cross-owner-0001');
    raise exception 'Cross-owner wallet was unexpectedly accepted' using errcode='P0001';
  exception when sqlstate '22023' then null;
  end;
  select count(*) into v_count from public.financial_transactions where idempotency_key='phase5-cross-owner-0001';
  if v_count <> 0 then raise exception 'Cross-owner attempt created a transaction'; end if;

  begin
    perform public.post_financial_transaction('expense',100,'JPY','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',null,null,'currency mismatch',v_at,'phase5-currency-key-0001');
    raise exception 'Currency mismatch was unexpectedly accepted' using errcode='P0001';
  exception when sqlstate '22023' then null;
  end;
  select count(*) into v_count from public.financial_transactions where idempotency_key='phase5-currency-key-0001';
  if v_count <> 0 then raise exception 'Currency mismatch created a transaction'; end if;

  begin
    insert into public.ledger_entries(user_id,transaction_id,wallet_id,signed_amount_minor)
    values ('33333333-3333-4333-8333-333333333333',v_income,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',1);
    raise exception 'Direct ledger insert unexpectedly succeeded' using errcode='P0001';
  exception when sqlstate '42501' then null;
  end;
end;
$$;
rollback;
select 'phase5_financial_rpc_integration: PASS' as test_result;
