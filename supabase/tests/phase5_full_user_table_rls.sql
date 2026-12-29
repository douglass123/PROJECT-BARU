-- Phase 5 comprehensive RLS integration test.
-- Run on development with a privileged SQL connection. Fixtures are rolled back.
begin;
insert into auth.users (
 id,aud,role,email,encrypted_password,raw_app_meta_data,raw_user_meta_data,
 created_at,updated_at,email_confirmed_at
) values
 ('55555555-5555-4555-8555-555555555555','authenticated','authenticated','phase5-rls-a@example.invalid','', '{}'::jsonb,'{"display_name":"RLS A"}'::jsonb,now(),now(),now()),
 ('66666666-6666-4666-8666-666666666666','authenticated','authenticated','phase5-rls-b@example.invalid','', '{}'::jsonb,'{"display_name":"RLS B"}'::jsonb,now(),now(),now());

insert into public.wallets(id,user_id,name,currency,opening_balance_minor)
values
 ('55555555-aaaa-4555-8555-555555555555','55555555-5555-4555-8555-555555555555','A wallet','IDR',0),
 ('66666666-aaaa-4666-8666-666666666666','66666666-6666-4666-8666-666666666666','B wallet','IDR',0);
insert into public.categories(user_id,name,kind,is_system)
values
 ('55555555-5555-4555-8555-555555555555','A private category','expense',false),
 ('66666666-6666-4666-8666-666666666666','B private category','expense',false);
insert into public.budgets(user_id,name,amount_minor,currency,period,starts_on,ends_on)
values
 ('55555555-5555-4555-8555-555555555555','A budget',10000,'IDR','monthly','2026-12-01','2026-12-31'),
 ('66666666-6666-4666-8666-666666666666','B budget',20000,'IDR','monthly','2026-12-01','2026-12-31');
insert into public.savings_goals(user_id,name,target_amount_minor,currency)
values
 ('55555555-5555-4555-8555-555555555555','A goal',50000,'IDR'),
 ('66666666-6666-4666-8666-666666666666','B goal',70000,'IDR');

set local role authenticated;
set local request.jwt.claim.sub='55555555-5555-4555-8555-555555555555';
do $$
declare n integer; affected integer; v_a_category uuid; v_b_category uuid; v_a_budget uuid; v_b_budget uuid; v_a_goal uuid; v_b_goal uuid; v_a_wallet uuid;
begin
 select id into v_a_category from public.categories where user_id=auth.uid() and name='A private category';
 select id into v_b_category from public.categories where name='B private category';
 select id into v_a_budget from public.budgets where user_id=auth.uid();
 select id into v_b_budget from public.budgets where name='B budget';
 select id into v_a_goal from public.savings_goals where user_id=auth.uid();
 select id into v_b_goal from public.savings_goals where name='B goal';
 select id into v_a_wallet from public.wallets where user_id=auth.uid();
 if v_a_category is null or v_b_category is not null then raise exception 'Category SELECT isolation failed'; end if;
 if v_a_budget is null or v_b_budget is not null then raise exception 'Budget SELECT isolation failed'; end if;
 if v_a_goal is null or v_b_goal is not null then raise exception 'Goal SELECT isolation failed'; end if;
 if v_a_wallet is null then raise exception 'Wallet SELECT failed'; end if;
 select count(*) into n from public.profiles where id=auth.uid();
 if n<>1 then raise exception 'Profile self SELECT failed'; end if;
 select count(*) into n from public.profiles where id='66666666-6666-4666-8666-666666666666';
 if n<>0 then raise exception 'Profile cross-user SELECT leaked'; end if;
 update public.wallets set name='A wallet edited' where id=v_a_wallet;
 update public.wallets set name='B wallet compromised' where id='66666666-aaaa-4666-8666-666666666666';
 get diagnostics affected = row_count;
 if affected<>0 then raise exception 'Cross-user wallet UPDATE succeeded'; end if;
 update public.categories set name='A private category edited' where id=v_a_category;
 update public.categories set name='B category compromised' where id=v_b_category;
 get diagnostics affected = row_count;
 if affected<>0 then raise exception 'Cross-user category UPDATE succeeded'; end if;
 update public.budgets set name='A budget edited' where id=v_a_budget;
 update public.budgets set name='B budget compromised' where id=v_b_budget;
 get diagnostics affected = row_count;
 if affected<>0 then raise exception 'Cross-user budget UPDATE succeeded'; end if;
 update public.savings_goals set name='A goal edited' where id=v_a_goal;
 update public.savings_goals set name='B goal compromised' where id=v_b_goal;
 get diagnostics affected = row_count;
 if affected<>0 then raise exception 'Cross-user goal UPDATE succeeded'; end if;
 begin insert into public.wallets(user_id,name,currency,opening_balance_minor) values('66666666-6666-4666-8666-666666666666','forbidden','IDR',0); raise exception 'Cross-user wallet INSERT unexpectedly succeeded' using errcode='P0001'; exception when sqlstate '42501' then null; end;
 begin insert into public.categories(user_id,name,kind,is_system) values('66666666-6666-4666-8666-666666666666','forbidden','expense',false); raise exception 'Cross-user category INSERT unexpectedly succeeded' using errcode='P0001'; exception when sqlstate '42501' then null; end;
 begin insert into public.budgets(user_id,name,amount_minor,currency,period,starts_on) values('66666666-6666-4666-8666-666666666666','forbidden',1,'IDR','monthly','2026-12-01'); raise exception 'Cross-user budget INSERT unexpectedly succeeded' using errcode='P0001'; exception when sqlstate '42501' then null; end;
 begin insert into public.savings_goals(user_id,name,target_amount_minor,currency) values('66666666-6666-4666-8666-666666666666','forbidden',1,'IDR'); raise exception 'Cross-user goal INSERT unexpectedly succeeded' using errcode='P0001'; exception when sqlstate '42501' then null; end;
 delete from public.wallets where id='66666666-aaaa-4666-8666-666666666666'; get diagnostics affected = row_count; if affected<>0 then raise exception 'Cross-user wallet DELETE succeeded'; end if;
 delete from public.categories where id=v_b_category; get diagnostics affected = row_count; if affected<>0 then raise exception 'Cross-user category DELETE succeeded'; end if;
 delete from public.budgets where id=v_b_budget; get diagnostics affected = row_count; if affected<>0 then raise exception 'Cross-user budget DELETE succeeded'; end if;
 delete from public.savings_goals where id=v_b_goal; get diagnostics affected = row_count; if affected<>0 then raise exception 'Cross-user goal DELETE succeeded'; end if;
 if has_table_privilege('anon','public.profiles','select') or has_table_privilege('anon','public.wallets','select') or has_table_privilege('anon','public.categories','select') or has_table_privilege('anon','public.budgets','select') or has_table_privilege('anon','public.savings_goals','select') or has_table_privilege('anon','public.financial_transactions','select') or has_table_privilege('anon','public.ledger_entries','select') then raise exception 'anon unexpectedly has SELECT grant on private tables'; end if;
 if has_table_privilege('authenticated','public.financial_transactions','insert') or has_table_privilege('authenticated','public.ledger_entries','insert') then raise exception 'authenticated unexpectedly has direct journal INSERT'; end if;
end $$;
set local request.jwt.claim.sub='66666666-6666-4666-8666-666666666666';
do $$
declare n integer;
begin
 select count(*) into n from public.wallets where name='B wallet'; if n<>1 then raise exception 'Owner B wallet isolation/retention failed'; end if;
 select count(*) into n from public.budgets where name='B budget'; if n<>1 then raise exception 'Owner B budget isolation/retention failed'; end if;
 select count(*) into n from public.savings_goals where name='B goal'; if n<>1 then raise exception 'Owner B goal isolation/retention failed'; end if;
end $$;
rollback;
select 'phase5_full_user_table_rls: PASS' as test_result;
