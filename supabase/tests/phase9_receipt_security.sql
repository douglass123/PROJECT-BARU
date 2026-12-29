-- Phase 9 receipt metadata and private bucket security test. All fixtures roll back.
begin;
insert into auth.users(id,aud,role,email,encrypted_password,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,email_confirmed_at)
values
 ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','authenticated','authenticated','phase9-receipt-a@example.invalid','', '{}'::jsonb,'{}'::jsonb,now(),now(),now()),
 ('cccccccc-cccc-4ccc-8ccc-cccccccccccc','authenticated','authenticated','phase9-receipt-b@example.invalid','', '{}'::jsonb,'{}'::jsonb,now(),now(),now());
insert into public.wallets(id,user_id,name,currency,opening_balance_minor)
values
 ('bbbbbbbb-aaaa-4bbb-8bbb-bbbbbbbbbbbb','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','Receipt A wallet','IDR',0),
 ('cccccccc-aaaa-4ccc-8ccc-cccccccccccc','cccccccc-cccc-4ccc-8ccc-cccccccccccc','Receipt B wallet','IDR',0);
insert into public.financial_transactions(id,user_id,kind,amount_minor,currency,destination_wallet_id,description,occurred_at,idempotency_key,request_hash)
values
 ('bbbbbbbb-1111-4bbb-8bbb-bbbbbbbbbbbb','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','income',100,'IDR','bbbbbbbb-aaaa-4bbb-8bbb-bbbbbbbbbbbb','own receipt tx',now(),'phase9-own-tx','test'),
 ('cccccccc-1111-4ccc-8ccc-cccccccccccc','cccccccc-cccc-4ccc-8ccc-cccccccccccc','income',100,'IDR','cccccccc-aaaa-4ccc-8ccc-cccccccccccc','other receipt tx',now(),'phase9-other-tx','test');
insert into public.receipt_documents(user_id,storage_path,original_filename,content_type,file_size_bytes)
values
 ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/a.jpg','a.jpg','image/jpeg',1024),
 ('cccccccc-cccc-4ccc-8ccc-cccccccccccc','cccccccc-cccc-4ccc-8ccc-cccccccccccc/b.jpg','b.jpg','image/jpeg',2048);

do $$
declare v_public boolean; v_limit bigint; v_policy_count integer;
begin
 select b.public into v_public from storage.buckets b where b.id='receipts';
 select b.file_size_limit into v_limit from storage.buckets b where b.id='receipts';
 if v_public is distinct from false then raise exception 'Receipt bucket must be private'; end if;
 if v_limit<>5242880 then raise exception 'Receipt bucket file limit must be 5 MB'; end if;
 select count(*) into v_policy_count from pg_policy p join pg_class c on c.oid=p.polrelid join pg_namespace ns on ns.oid=c.relnamespace
 where ns.nspname='storage' and c.relname='objects' and p.polname in ('receipt_objects_upload_own','receipt_objects_read_own','receipt_objects_delete_own');
 if v_policy_count<>3 then raise exception 'Expected three receipt storage policies, found %',v_policy_count; end if;
end $$;

set local role authenticated;
set local request.jwt.claim.sub='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
do $$
declare n integer; affected integer;
begin
 select count(*) into n from public.receipt_documents;
 if n<>1 then raise exception 'Receipt metadata RLS isolation failed'; end if;
 update public.receipt_documents set status='posted',posted_transaction_id='bbbbbbbb-1111-4bbb-8bbb-bbbbbbbbbbbb' where original_filename='a.jpg';
 begin
  update public.receipt_documents set status='posted',posted_transaction_id='cccccccc-1111-4ccc-8ccc-cccccccccccc' where original_filename='a.jpg';
  raise exception 'Receipt linked to another user transaction' using errcode='P0001';
 exception when sqlstate '23503' then null;
 end;
 update public.receipt_documents set status='reviewed' where original_filename='b.jpg';
 get diagnostics affected=row_count;
 if affected<>0 then raise exception 'Cross-owner receipt update succeeded'; end if;
 delete from public.receipt_documents where original_filename='b.jpg';
 get diagnostics affected=row_count;
 if affected<>0 then raise exception 'Cross-owner receipt delete succeeded'; end if;
 if has_table_privilege('anon','public.receipt_documents','select') or has_table_privilege('anon','public.receipt_documents','insert') then
  raise exception 'anon has access to receipt metadata';
 end if;
end $$;
rollback;
select 'phase9_receipt_security: PASS' as test_result;
