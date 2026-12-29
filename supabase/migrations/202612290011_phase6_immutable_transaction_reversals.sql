-- Phase 6: immutable reversal workflow.
alter table public.financial_transactions
 add column if not exists reversal_of_transaction_id uuid
 references public.financial_transactions(id) on delete restrict;

create unique index if not exists financial_transactions_one_reversal_per_original_idx
 on public.financial_transactions(reversal_of_transaction_id)
 where reversal_of_transaction_id is not null;

alter table public.financial_transactions
 add constraint financial_transactions_reversal_shape_check
 check (reversal_of_transaction_id is null or kind='reversal');

create or replace function private.reverse_financial_transaction(
 p_original_transaction_id uuid,
 p_reason text,
 p_idempotency_key text
) returns uuid
language plpgsql security definer set search_path='' as $$
declare
 v_user_id uuid:=auth.uid();
 v_original public.financial_transactions%rowtype;
 v_existing_id uuid;
 v_existing_hash text;
 v_request_hash text;
 v_reversal_id uuid;
 v_ledger_count integer;
 v_expected_count integer;
begin
 if v_user_id is null then raise exception 'Authentication required' using errcode='28000'; end if;
 if p_original_transaction_id is null then raise exception 'Original transaction is required' using errcode='22023'; end if;
 if p_idempotency_key is null or length(p_idempotency_key)<8 or length(p_idempotency_key)>128 then
  raise exception 'Idempotency key must contain 8 to 128 characters' using errcode='22023';
 end if;
 if p_reason is not null and length(trim(p_reason))>500 then
  raise exception 'Reversal reason is too long' using errcode='22023';
 end if;

 v_request_hash:=encode(extensions.digest(convert_to(jsonb_build_object(
  'original_transaction_id',p_original_transaction_id,
  'reason',nullif(trim(p_reason),'')
 )::text,'UTF8'),'sha256'),'hex');

 select t.id,t.request_hash into v_existing_id,v_existing_hash
 from public.financial_transactions t
 where t.user_id=v_user_id and t.idempotency_key=p_idempotency_key;
 if found then
  if v_existing_hash is distinct from v_request_hash then
   raise exception 'Idempotency key was already used for a different reversal request' using errcode='23505';
  end if;
  return v_existing_id;
 end if;

 select * into v_original
 from public.financial_transactions t
 where t.id=p_original_transaction_id and t.user_id=v_user_id
 for update;
 if not found then raise exception 'Original transaction not found' using errcode='22023'; end if;
 if v_original.kind not in ('income','expense','transfer') or v_original.reversal_of_transaction_id is not null then
  raise exception 'Only an original posted income, expense or transfer can be reversed' using errcode='22023';
 end if;

 select r.id into v_existing_id
 from public.financial_transactions r
 where r.user_id=v_user_id and r.reversal_of_transaction_id=v_original.id;
 if found then raise exception 'This transaction has already been reversed' using errcode='23505'; end if;

 perform w.id
 from public.wallets w
 where w.user_id=v_user_id and w.id in (v_original.source_wallet_id,v_original.destination_wallet_id)
 order by w.id
 for update;

 v_expected_count:=case when v_original.kind='transfer' then 2 else 1 end;
 select count(*) into v_ledger_count
 from public.ledger_entries le
 where le.user_id=v_user_id and le.transaction_id=v_original.id;
 if v_ledger_count<>v_expected_count then
  raise exception 'Original ledger entries are incomplete; reversal was blocked' using errcode='23514';
 end if;

 insert into public.financial_transactions(
  user_id,kind,amount_minor,currency,source_wallet_id,destination_wallet_id,
  category_id,description,occurred_at,idempotency_key,request_hash,reversal_of_transaction_id
 )
 values(
  v_user_id,'reversal',v_original.amount_minor,v_original.currency,
  v_original.destination_wallet_id,v_original.source_wallet_id,null,
  coalesce(nullif(trim(p_reason),''),'Reversal of transaction '||v_original.id::text),
  now(),p_idempotency_key,v_request_hash,v_original.id
 )
 on conflict(user_id,idempotency_key) do nothing
 returning id into v_reversal_id;

 if v_reversal_id is null then
  select t.id,t.request_hash into v_existing_id,v_existing_hash
  from public.financial_transactions t
  where t.user_id=v_user_id and t.idempotency_key=p_idempotency_key;
  if v_existing_hash is distinct from v_request_hash then
   raise exception 'Idempotency key was already used for a different reversal request' using errcode='23505';
  end if;
  return v_existing_id;
 end if;

 insert into public.ledger_entries(user_id,transaction_id,wallet_id,signed_amount_minor)
 select v_user_id,v_reversal_id,le.wallet_id,-le.signed_amount_minor
 from public.ledger_entries le
 where le.user_id=v_user_id and le.transaction_id=v_original.id;

 return v_reversal_id;
end;
$$;

revoke all on function private.reverse_financial_transaction(uuid,text,text) from public,anon;
grant execute on function private.reverse_financial_transaction(uuid,text,text) to authenticated;

create or replace function public.reverse_financial_transaction(
 p_original_transaction_id uuid,p_reason text default null,p_idempotency_key text default null
) returns uuid language sql security invoker set search_path='' as $$
 select private.reverse_financial_transaction(p_original_transaction_id,p_reason,p_idempotency_key);
$$;
revoke all on function public.reverse_financial_transaction(uuid,text,text) from public,anon;
grant execute on function public.reverse_financial_transaction(uuid,text,text) to authenticated;
notify pgrst,'reload schema';
