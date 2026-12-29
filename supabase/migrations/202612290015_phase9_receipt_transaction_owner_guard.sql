-- Ensure a receipt can only reference a transaction owned by the same user.
create or replace function private.validate_receipt_transaction_owner()
returns trigger
language plpgsql
security invoker
set search_path=''
as $$
begin
 if new.posted_transaction_id is not null then
  perform 1
  from public.financial_transactions t
  where t.id=new.posted_transaction_id
    and t.user_id=new.user_id;
  if not found then
   raise exception 'Receipt transaction must belong to the receipt owner'
    using errcode='23503';
  end if;
 end if;
 new.updated_at:=now();
 return new;
end;
$$;
revoke all on function private.validate_receipt_transaction_owner() from public,anon,authenticated;
drop trigger if exists receipt_transaction_owner_guard on public.receipt_documents;
create trigger receipt_transaction_owner_guard
 before insert or update on public.receipt_documents
 for each row execute function private.validate_receipt_transaction_owner();
