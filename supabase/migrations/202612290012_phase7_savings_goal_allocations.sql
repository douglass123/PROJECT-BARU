-- Phase 7: ledger-backed virtual-envelope allocations for savings goals.
create table public.savings_goal_allocation_entries (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 goal_id uuid not null references public.savings_goals(id) on delete restrict,
 wallet_id uuid not null references public.wallets(id) on delete restrict,
 kind text not null check (kind in ('contribution','release')),
 amount_minor bigint not null check (amount_minor>0),
 signed_amount_minor bigint not null check (signed_amount_minor<>0),
 idempotency_key text not null check (length(idempotency_key) between 8 and 128),
 request_hash text not null,
 created_at timestamptz not null default now(),
 unique(user_id,idempotency_key),
 check ((kind='contribution' and signed_amount_minor=amount_minor) or (kind='release' and signed_amount_minor=-amount_minor))
);
create index savings_goal_allocations_goal_idx on public.savings_goal_allocation_entries(user_id,goal_id,created_at desc);
create index savings_goal_allocations_wallet_idx on public.savings_goal_allocation_entries(user_id,wallet_id,created_at desc);
alter table public.savings_goal_allocation_entries enable row level security;
create policy savings_goal_allocations_select_own on public.savings_goal_allocation_entries
 for select to authenticated using ((select auth.uid())=user_id);
revoke all on table public.savings_goal_allocation_entries from public,anon,authenticated;
grant select on table public.savings_goal_allocation_entries to authenticated;

create or replace view public.savings_goal_balances
with (security_invoker=true)
as
select user_id,goal_id,sum(signed_amount_minor)::numeric as saved_minor,count(*)::bigint as entry_count
from public.savings_goal_allocation_entries
group by user_id,goal_id;
revoke all on public.savings_goal_balances from public,anon;
grant select on public.savings_goal_balances to authenticated;

create or replace function private.allocate_savings_goal(
 p_goal_id uuid,p_wallet_id uuid,p_kind text,p_amount_minor bigint,p_idempotency_key text
) returns uuid
language plpgsql security definer set search_path='' as $$
declare
 v_user_id uuid:=auth.uid();
 v_goal public.savings_goals%rowtype;
 v_wallet public.wallets%rowtype;
 v_existing_id uuid;
 v_existing_hash text;
 v_request_hash text;
 v_entry_id uuid;
 v_wallet_balance numeric;
 v_reserved numeric;
 v_goal_saved numeric;
 v_available numeric;
 v_signed_amount bigint;
begin
 if v_user_id is null then raise exception 'Authentication required' using errcode='28000'; end if;
 if p_goal_id is null or p_wallet_id is null then raise exception 'Goal and wallet are required' using errcode='22023'; end if;
 if p_kind not in ('contribution','release') then raise exception 'Unsupported allocation kind' using errcode='22023'; end if;
 if p_amount_minor is null or p_amount_minor<=0 then raise exception 'Amount must be greater than zero' using errcode='22023'; end if;
 if p_idempotency_key is null or length(p_idempotency_key)<8 or length(p_idempotency_key)>128 then raise exception 'Idempotency key must contain 8 to 128 characters' using errcode='22023'; end if;

 v_request_hash:=encode(extensions.digest(convert_to(jsonb_build_object('goal_id',p_goal_id,'wallet_id',p_wallet_id,'kind',p_kind,'amount_minor',p_amount_minor)::text,'UTF8'),'sha256'),'hex');
 select id,request_hash into v_existing_id,v_existing_hash
 from public.savings_goal_allocation_entries
 where user_id=v_user_id and idempotency_key=p_idempotency_key;
 if found then
  if v_existing_hash is distinct from v_request_hash then raise exception 'Idempotency key was already used for a different allocation' using errcode='23505'; end if;
  return v_existing_id;
 end if;

 select * into v_wallet from public.wallets w
 where w.id=p_wallet_id and w.user_id=v_user_id and w.archived_at is null
 for update;
 if not found then raise exception 'Wallet not found or unavailable' using errcode='22023'; end if;

 select * into v_goal from public.savings_goals g
 where g.id=p_goal_id and g.user_id=v_user_id
 for update;
 if not found then raise exception 'Savings goal not found' using errcode='22023'; end if;
 if v_goal.currency<>v_wallet.currency then raise exception 'Goal and wallet currency mismatch' using errcode='22023'; end if;

 select v_wallet.opening_balance_minor+coalesce(sum(le.signed_amount_minor),0)
 into v_wallet_balance
 from public.ledger_entries le
 where le.user_id=v_user_id and le.wallet_id=p_wallet_id;
 -- The aggregate returns one row even when there are no ledger entries.
 select coalesce(sum(e.signed_amount_minor),0) into v_reserved
 from public.savings_goal_allocation_entries e
 where e.user_id=v_user_id and e.wallet_id=p_wallet_id;
 select coalesce(sum(e.signed_amount_minor),0) into v_goal_saved
 from public.savings_goal_allocation_entries e
 where e.user_id=v_user_id and e.goal_id=p_goal_id;

 if p_kind='contribution' then
  v_available:=v_wallet_balance-v_reserved;
  if p_amount_minor>v_available then raise exception 'Contribution exceeds available wallet balance' using errcode='22023'; end if;
  v_signed_amount:=p_amount_minor;
 else
  if p_amount_minor>v_goal_saved then raise exception 'Release exceeds this goal balance' using errcode='22023'; end if;
  v_signed_amount:=-p_amount_minor;
 end if;

 insert into public.savings_goal_allocation_entries(user_id,goal_id,wallet_id,kind,amount_minor,signed_amount_minor,idempotency_key,request_hash)
 values(v_user_id,p_goal_id,p_wallet_id,p_kind,p_amount_minor,v_signed_amount,p_idempotency_key,v_request_hash)
 on conflict(user_id,idempotency_key) do nothing
 returning id into v_entry_id;
 if v_entry_id is null then
  select id,request_hash into v_existing_id,v_existing_hash
  from public.savings_goal_allocation_entries
  where user_id=v_user_id and idempotency_key=p_idempotency_key;
  if v_existing_hash is distinct from v_request_hash then raise exception 'Idempotency key was already used for a different allocation' using errcode='23505'; end if;
  return v_existing_id;
 end if;
 return v_entry_id;
end;
$$;
revoke all on function private.allocate_savings_goal(uuid,uuid,text,bigint,text) from public,anon;
grant execute on function private.allocate_savings_goal(uuid,uuid,text,bigint,text) to authenticated;

create or replace function public.allocate_savings_goal(
 p_goal_id uuid,p_wallet_id uuid,p_kind text,p_amount_minor bigint,p_idempotency_key text
) returns uuid language sql security invoker set search_path='' as $$
 select private.allocate_savings_goal(p_goal_id,p_wallet_id,p_kind,p_amount_minor,p_idempotency_key);
$$;
revoke all on function public.allocate_savings_goal(uuid,uuid,text,bigint,text) from public,anon;
grant execute on function public.allocate_savings_goal(uuid,uuid,text,bigint,text) to authenticated;
notify pgrst,'reload schema';
