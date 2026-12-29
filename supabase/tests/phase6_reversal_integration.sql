-- Phase 6 reversal integration test. Run privileged on development; all fixtures roll back.
begin;
insert into auth.users(id,aud,role,email,encrypted_password,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,email_confirmed_at)
values
 ('77777777-7777-4777-8777-777777777777','authenticated','authenticated','phase6-reversal-a@example.invalid','', '{}'::jsonb,'{}'::jsonb,now(),now(),now()),
 ('88888888-8888-4888-8888-888888888888','authenticated','authenticated','phase6-reversal-b@example.invalid','', '{}'::jsonb,'{}'::jsonb,now(),now(),now());
insert into public.wallets(id,user_id,name,currency,opening_balance_minor)
values
 ('77777777-aaaa-4777-8777-777777777777','77777777-7777-4777-8777-777777777777','Reversal A','IDR',0),
 ('77777777-bbbb-4777-8777-777777777777','77777777-7777-4777-8777-777777777777','Reversal B','IDR',0),
 ('88888888-aaaa-4888-8888-888888888888','88888888-8888-4888-8888-888888888888','Other owner','IDR',0);
insert into public.financial_transactions(user_id,kind,amount_minor,currency,destination_wallet_id,description,occurred_at,idempotency_key,request_hash)
values ('88888888-8888-4888-8888-888888888888','income',100,'IDR','88888888-aaaa-4888-8888-888888888888','other owner income',now(),'phase6-other-owner','fixture-hash');
insert into public.ledger_entries(user_id,transaction_id,wallet_id,signed_amount_minor)
select '88888888-8888-4888-8888-888888888888',id,'88888888-aaaa-4888-8888-888888888888',100 from public.financial_transactions where idempotency_key='phase6-other-owner';

set local role authenticated;
set local request.jwt.claim.sub='77777777-7777-4777-8777-777777777777';
do $$
declare
 v_income uuid; v_expense uuid; v_transfer uuid; v_reversal uuid; v_replay uuid;
 v_count integer; v_a numeric; v_b numeric; v_ledger numeric;
begin
 v_income:=public.post_financial_transaction('income',2000,'IDR',null,'77777777-aaaa-4777-8777-777777777777',null,'income to reverse',now(),'phase6-income-key-01');
 v_reversal:=public.reverse_financial_transaction(v_income,'mistaken income','phase6-reverse-key-01');
 v_replay:=public.reverse_financial_transaction(v_income,'mistaken income','phase6-reverse-key-01');
 if v_reversal<>v_replay then raise exception 'Reversal idempotent replay returned a different ID'; end if;
 select count(*) into v_count from public.ledger_entries where transaction_id=v_reversal;
 if v_count<>1 then raise exception 'Income reversal must write one inverse ledger leg'; end if;
 select sum(signed_amount_minor) into v_ledger from public.ledger_entries where wallet_id='77777777-aaaa-4777-8777-777777777777';
 if v_ledger<>0 then raise exception 'Income reversal failed to restore wallet ledger to zero'; end if;
 begin
  perform public.reverse_financial_transaction(v_income,'second attempt','phase6-reverse-key-02');
  raise exception 'A second reversal was unexpectedly accepted' using errcode='P0001';
 exception when sqlstate '23505' then null; end;

 v_expense:=public.post_financial_transaction('expense',500,'IDR','77777777-aaaa-4777-8777-777777777777',null,null,'expense to reverse',now(),'phase6-expense-key-01');
 perform public.reverse_financial_transaction(v_expense,'expense correction','phase6-reverse-key-03');

 v_transfer:=public.post_financial_transaction('transfer',300,'IDR','77777777-aaaa-4777-8777-777777777777','77777777-bbbb-4777-8777-777777777777',null,'transfer to reverse',now(),'phase6-transfer-key-01');
 v_reversal:=public.reverse_financial_transaction(v_transfer,'transfer correction','phase6-reverse-key-04');
 select count(*),coalesce(sum(signed_amount_minor),0) into v_count,v_ledger from public.ledger_entries where transaction_id=v_reversal;
 if v_count<>2 or v_ledger<>0 then raise exception 'Transfer reversal did not write balanced inverse legs'; end if;

 select coalesce(sum(le.signed_amount_minor),0) into v_a from public.ledger_entries le where le.wallet_id='77777777-aaaa-4777-8777-777777777777';
 select coalesce(sum(le.signed_amount_minor),0) into v_b from public.ledger_entries le where le.wallet_id='77777777-bbbb-4777-8777-777777777777';
 if v_a<>0 or v_b<>0 then raise exception 'Reversed income/expense/transfer did not restore both wallets'; end if;

 begin
  perform public.reverse_financial_transaction(
   (select id from public.financial_transactions where idempotency_key='phase6-other-owner'),
   'cross-user attempt','phase6-cross-user-key');
  raise exception 'Unexpected ownership result';
 exception when sqlstate '22023' then null; end;
end $$;
rollback;
select 'phase6_reversal_integration: PASS' as test_result;
