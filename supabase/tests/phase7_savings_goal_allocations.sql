-- Phase 7 savings-goal allocation integration test. Run privileged on development; all fixtures roll back.
begin;
insert into auth.users(id,aud,role,email,encrypted_password,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,email_confirmed_at)
values
 ('99999999-9999-4999-8999-999999999999','authenticated','authenticated','phase7-goal-a@example.invalid','', '{}'::jsonb,'{}'::jsonb,now(),now(),now()),
 ('aaaaaaaa-1111-4111-8111-111111111111','authenticated','authenticated','phase7-goal-b@example.invalid','', '{}'::jsonb,'{}'::jsonb,now(),now(),now());
insert into public.wallets(id,user_id,name,currency,opening_balance_minor)
values
 ('99999999-aaaa-4999-8999-999999999999','99999999-9999-4999-8999-999999999999','Goal wallet A','IDR',0),
 ('99999999-bbbb-4999-8999-999999999999','99999999-9999-4999-8999-999999999999','Goal wallet A JPY','JPY',0),
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','aaaaaaaa-1111-4111-8111-111111111111','Goal wallet B','IDR',0);
insert into public.savings_goals(id,user_id,name,target_amount_minor,currency)
values
 ('99999999-cccc-4999-8999-999999999999','99999999-9999-4999-8999-999999999999','Emergency fund',10000,'IDR'),
 ('aaaaaaaa-bbbb-4aaa-8aaa-aaaaaaaaaaaa','aaaaaaaa-1111-4111-8111-111111111111','Private goal B',5000,'IDR');

set local role authenticated;
set local request.jwt.claim.sub='99999999-9999-4999-8999-999999999999';
do $$
declare
 v_income uuid; v_entry uuid; v_replay uuid; v_saved numeric; v_wallet_balance numeric; v_reserved numeric; v_count integer;
begin
 v_income:=public.post_financial_transaction('income',10000,'IDR',null,'99999999-aaaa-4999-8999-999999999999',null,'seed funds',now(),'phase7-income-key-01');
 v_entry:=public.allocate_savings_goal('99999999-cccc-4999-8999-999999999999','99999999-aaaa-4999-8999-999999999999','contribution',6000,'phase7-allocation-01');
 v_replay:=public.allocate_savings_goal('99999999-cccc-4999-8999-999999999999','99999999-aaaa-4999-8999-999999999999','contribution',6000,'phase7-allocation-01');
 if v_entry<>v_replay then raise exception 'Allocation idempotency replay failed'; end if;
 select saved_minor into v_saved from public.savings_goal_balances where goal_id='99999999-cccc-4999-8999-999999999999';
 if v_saved<>6000 then raise exception 'Goal balance expected 6000, got %',v_saved; end if;
 select coalesce(sum(signed_amount_minor),0) into v_wallet_balance from public.ledger_entries where wallet_id='99999999-aaaa-4999-8999-999999999999';
 if v_wallet_balance<>10000 then raise exception 'Virtual earmark must not change actual wallet ledger balance'; end if;
 select coalesce(sum(signed_amount_minor),0) into v_reserved from public.savings_goal_allocation_entries where wallet_id='99999999-aaaa-4999-8999-999999999999';
 if 10000-v_reserved<>4000 then raise exception 'Available wallet balance after earmark should be 4000'; end if;

 begin
  perform public.allocate_savings_goal('99999999-cccc-4999-8999-999999999999','99999999-aaaa-4999-8999-999999999999','contribution',5000,'phase7-too-much-01');
  raise exception 'Over-allocation unexpectedly succeeded' using errcode='P0001';
 exception when sqlstate '22023' then null; end;
 begin
  perform public.allocate_savings_goal('99999999-cccc-4999-8999-999999999999','99999999-aaaa-4999-8999-999999999999','contribution',5000,'phase7-allocation-01');
  raise exception 'Idempotency key payload mismatch unexpectedly succeeded' using errcode='P0001';
 exception when sqlstate '23505' then null; end;

 perform public.allocate_savings_goal('99999999-cccc-4999-8999-999999999999','99999999-aaaa-4999-8999-999999999999','release',2000,'phase7-release-01');
 select saved_minor into v_saved from public.savings_goal_balances where goal_id='99999999-cccc-4999-8999-999999999999';
 if v_saved<>4000 then raise exception 'Goal balance after release expected 4000, got %',v_saved; end if;
 begin
  perform public.allocate_savings_goal('99999999-cccc-4999-8999-999999999999','99999999-aaaa-4999-8999-999999999999','release',5000,'phase7-release-too-much');
  raise exception 'Over-release unexpectedly succeeded' using errcode='P0001';
 exception when sqlstate '22023' then null; end;
 begin
  perform public.allocate_savings_goal('99999999-cccc-4999-8999-999999999999','99999999-bbbb-4999-8999-999999999999','contribution',100,'phase7-currency-mismatch');
  raise exception 'Currency mismatch unexpectedly succeeded' using errcode='P0001';
 exception when sqlstate '22023' then null; end;
 begin
  perform public.allocate_savings_goal('aaaaaaaa-bbbb-4aaa-8aaa-aaaaaaaaaaaa','99999999-aaaa-4999-8999-999999999999','contribution',100,'phase7-cross-owner-goal');
  raise exception 'Cross-owner goal unexpectedly accepted' using errcode='P0001';
 exception when sqlstate '22023' then null; end;
 begin
  insert into public.savings_goal_allocation_entries(user_id,goal_id,wallet_id,kind,amount_minor,signed_amount_minor,idempotency_key,request_hash)
  values(auth.uid(),'99999999-cccc-4999-8999-999999999999','99999999-aaaa-4999-8999-999999999999','contribution',1,1,'phase7-direct-insert','x');
  raise exception 'Direct allocation insert unexpectedly succeeded' using errcode='P0001';
 exception when sqlstate '42501' then null; end;
 select count(*) into v_count from public.savings_goal_allocation_entries;
 if v_count<>2 then raise exception 'Expected two persisted allocation entries, got %',v_count; end if;
end $$;
set local request.jwt.claim.sub='aaaaaaaa-1111-4111-8111-111111111111';
do $$
declare n integer;
begin
 select count(*) into n from public.savings_goal_allocation_entries;
 if n<>0 then raise exception 'Other user can read private goal allocation entries'; end if;
 select count(*) into n from public.savings_goal_balances;
 if n<>0 then raise exception 'Other user can read private goal balance view'; end if;
end $$;
rollback;
select 'phase7_savings_goal_allocations: PASS' as test_result;
