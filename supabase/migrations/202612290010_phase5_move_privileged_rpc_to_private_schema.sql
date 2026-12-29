-- Move privileged journal logic into a non-exposed schema.
-- The public RPC remains a SECURITY INVOKER façade for PostgREST.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

create or replace function private.post_financial_transaction(
 p_kind text,p_amount_minor bigint,p_currency text,p_source_wallet_id uuid default null,
 p_destination_wallet_id uuid default null,p_category_id uuid default null,p_description text default null,
 p_occurred_at timestamptz default now(),p_idempotency_key text default null
) returns uuid language plpgsql security definer set search_path='' as $$
declare
 v_user_id uuid:=auth.uid(); v_transaction_id uuid; v_existing_hash text; v_request_hash text;
 v_source_currency text; v_destination_currency text;
 v_occurred_at timestamptz:=coalesce(p_occurred_at,now()); v_description text:=nullif(trim(p_description),'');
begin
 if v_user_id is null then raise exception 'Authentication required' using errcode='28000'; end if;
 if p_kind is null or p_kind not in ('income','expense','transfer') then raise exception 'Unsupported transaction kind' using errcode='22023'; end if;
 if p_amount_minor is null or p_amount_minor<=0 then raise exception 'Amount must be greater than zero' using errcode='22023'; end if;
 if p_currency is null or p_currency not in ('IDR','JPY','USD') then raise exception 'Currency is not supported' using errcode='22023'; end if;
 if p_idempotency_key is null or length(p_idempotency_key)<8 or length(p_idempotency_key)>128 then raise exception 'Idempotency key must contain 8 to 128 characters' using errcode='22023'; end if;
 if v_description is not null and length(v_description)>500 then raise exception 'Description is too long' using errcode='22023'; end if;
 if p_kind='income' and (p_source_wallet_id is not null or p_destination_wallet_id is null) then raise exception 'Income requires only a destination wallet' using errcode='22023';
 elsif p_kind='expense' and (p_source_wallet_id is null or p_destination_wallet_id is not null) then raise exception 'Expense requires only a source wallet' using errcode='22023';
 elsif p_kind='transfer' and (p_source_wallet_id is null or p_destination_wallet_id is null or p_source_wallet_id=p_destination_wallet_id or p_category_id is not null) then raise exception 'Transfer requires two different wallets and no category' using errcode='22023'; end if;
 perform w.id from public.wallets w where w.user_id=v_user_id and w.id in (p_source_wallet_id,p_destination_wallet_id) order by w.id for update;
 if p_source_wallet_id is not null then
  select w.currency into v_source_currency from public.wallets w where w.id=p_source_wallet_id and w.user_id=v_user_id and w.archived_at is null;
  if not found then raise exception 'Source wallet not found or unavailable' using errcode='22023'; end if;
  if v_source_currency<>p_currency then raise exception 'Source wallet currency mismatch' using errcode='22023'; end if;
 end if;
 if p_destination_wallet_id is not null then
  select w.currency into v_destination_currency from public.wallets w where w.id=p_destination_wallet_id and w.user_id=v_user_id and w.archived_at is null;
  if not found then raise exception 'Destination wallet not found or unavailable' using errcode='22023'; end if;
  if v_destination_currency<>p_currency then raise exception 'Destination wallet currency mismatch' using errcode='22023'; end if;
 end if;
 if p_category_id is not null then
  perform 1 from public.categories c where c.id=p_category_id and c.kind=p_kind and (c.user_id=v_user_id or c.is_system);
  if not found then raise exception 'Category is invalid for this transaction' using errcode='22023'; end if;
 end if;
 v_request_hash:=encode(extensions.digest(convert_to(jsonb_build_object('kind',p_kind,'amount_minor',p_amount_minor,'currency',p_currency,'source_wallet_id',p_source_wallet_id,'destination_wallet_id',p_destination_wallet_id,'category_id',p_category_id,'description',v_description,'occurred_at',v_occurred_at)::text,'UTF8'),'sha256'),'hex');
 insert into public.financial_transactions(user_id,kind,amount_minor,currency,source_wallet_id,destination_wallet_id,category_id,description,occurred_at,idempotency_key,request_hash)
 values(v_user_id,p_kind,p_amount_minor,p_currency,p_source_wallet_id,p_destination_wallet_id,p_category_id,v_description,v_occurred_at,p_idempotency_key,v_request_hash)
 on conflict(user_id,idempotency_key) do nothing returning id into v_transaction_id;
 if v_transaction_id is null then
  select t.id,t.request_hash into v_transaction_id,v_existing_hash from public.financial_transactions t where t.user_id=v_user_id and t.idempotency_key=p_idempotency_key;
  if v_existing_hash is distinct from v_request_hash then raise exception 'Idempotency key was already used for a different request' using errcode='23505'; end if;
  return v_transaction_id;
 end if;
 if p_kind='income' then
  insert into public.ledger_entries(user_id,transaction_id,wallet_id,signed_amount_minor) values(v_user_id,v_transaction_id,p_destination_wallet_id,p_amount_minor);
 elsif p_kind='expense' then
  insert into public.ledger_entries(user_id,transaction_id,wallet_id,signed_amount_minor) values(v_user_id,v_transaction_id,p_source_wallet_id,-p_amount_minor);
 else
  insert into public.ledger_entries(user_id,transaction_id,wallet_id,signed_amount_minor) values(v_user_id,v_transaction_id,p_source_wallet_id,-p_amount_minor),(v_user_id,v_transaction_id,p_destination_wallet_id,p_amount_minor);
 end if;
 return v_transaction_id;
end; $$;

revoke all on function private.post_financial_transaction(text,bigint,text,uuid,uuid,uuid,text,timestamptz,text) from public, anon;
grant execute on function private.post_financial_transaction(text,bigint,text,uuid,uuid,uuid,text,timestamptz,text) to authenticated;

create or replace function public.post_financial_transaction(
 p_kind text,p_amount_minor bigint,p_currency text,p_source_wallet_id uuid default null,
 p_destination_wallet_id uuid default null,p_category_id uuid default null,p_description text default null,
 p_occurred_at timestamptz default now(),p_idempotency_key text default null
) returns uuid language sql security invoker set search_path='' as $$
 select private.post_financial_transaction(
  p_kind,p_amount_minor,p_currency,p_source_wallet_id,p_destination_wallet_id,
  p_category_id,p_description,p_occurred_at,p_idempotency_key
 );
$$;
revoke all on function public.post_financial_transaction(text,bigint,text,uuid,uuid,uuid,text,timestamptz,text) from public, anon;
grant execute on function public.post_financial_transaction(text,bigint,text,uuid,uuid,uuid,text,timestamptz,text) to authenticated;
notify pgrst, 'reload schema';
