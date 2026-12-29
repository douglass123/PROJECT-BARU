-- Initial schema baseline. Apply to a development project first, after review.
create extension if not exists pgcrypto;
create table public.profiles (id uuid primary key references auth.users(id) on delete cascade, display_name text, preferred_currency text not null default 'IDR' check (preferred_currency ~ '^[A-Z]{3}$'), created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table public.wallets (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, name text not null check (length(trim(name)) between 1 and 80), currency text not null check (currency ~ '^[A-Z]{3}$'), opening_balance_minor bigint not null default 0 check (opening_balance_minor >= 0), created_at timestamptz not null default now(), archived_at timestamptz);
create table public.categories (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete cascade, name text not null check (length(trim(name)) between 1 and 60), kind text not null check (kind in ('income','expense')), is_system boolean not null default false, created_at timestamptz not null default now(), check ((is_system and user_id is null) or (not is_system and user_id is not null)));
create table public.financial_transactions (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, kind text not null check (kind in ('income','expense','transfer','reversal')), amount_minor bigint not null check (amount_minor > 0), currency text not null check (currency ~ '^[A-Z]{3}$'), source_wallet_id uuid references public.wallets(id), destination_wallet_id uuid references public.wallets(id), category_id uuid references public.categories(id), description text check (description is null or length(description) <= 500), occurred_at timestamptz not null default now(), idempotency_key text not null check (length(idempotency_key) between 8 and 128), created_at timestamptz not null default now(), unique (user_id,idempotency_key), check ((kind='income' and source_wallet_id is null and destination_wallet_id is not null) or (kind='expense' and source_wallet_id is not null and destination_wallet_id is null) or (kind='transfer' and source_wallet_id is not null and destination_wallet_id is not null and source_wallet_id <> destination_wallet_id) or kind='reversal'));
create table public.ledger_entries (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, transaction_id uuid not null references public.financial_transactions(id) on delete restrict, wallet_id uuid not null references public.wallets(id) on delete restrict, signed_amount_minor bigint not null check (signed_amount_minor <> 0), created_at timestamptz not null default now());
create table public.budgets (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, category_id uuid references public.categories(id), name text not null check (length(trim(name)) between 1 and 100), amount_minor bigint not null check (amount_minor > 0), currency text not null check (currency ~ '^[A-Z]{3}$'), period text not null check (period in ('weekly','monthly','yearly')), starts_on date not null, ends_on date, created_at timestamptz not null default now(), check (ends_on is null or ends_on >= starts_on));
create table public.savings_goals (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, name text not null check (length(trim(name)) between 1 and 100), target_amount_minor bigint not null check (target_amount_minor > 0), currency text not null check (currency ~ '^[A-Z]{3}$'), target_date date, created_at timestamptz not null default now());
create index wallets_user_created_idx on public.wallets(user_id,created_at desc);
create index transactions_user_occurred_idx on public.financial_transactions(user_id,occurred_at desc);
create index ledger_user_wallet_idx on public.ledger_entries(user_id,wallet_id,created_at desc);
create index ledger_transaction_idx on public.ledger_entries(transaction_id);
create index budgets_user_period_idx on public.budgets(user_id,starts_on desc);
create index goals_user_created_idx on public.savings_goals(user_id,created_at desc);
alter table public.profiles enable row level security;
alter table public.wallets enable row level security;
alter table public.categories enable row level security;
alter table public.financial_transactions enable row level security;
alter table public.ledger_entries enable row level security;
alter table public.budgets enable row level security;
alter table public.savings_goals enable row level security;
create policy profiles_select_own on public.profiles for select to authenticated using ((select auth.uid())=id);
create policy profiles_insert_own on public.profiles for insert to authenticated with check ((select auth.uid())=id);
create policy profiles_update_own on public.profiles for update to authenticated using ((select auth.uid())=id) with check ((select auth.uid())=id);
create policy wallets_select_own on public.wallets for select to authenticated using ((select auth.uid())=user_id);
create policy wallets_insert_own on public.wallets for insert to authenticated with check ((select auth.uid())=user_id);
create policy wallets_update_own on public.wallets for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create policy wallets_delete_own on public.wallets for delete to authenticated using ((select auth.uid())=user_id);
create policy categories_select_available on public.categories for select to authenticated using (user_id=(select auth.uid()) or is_system);
create policy categories_insert_own on public.categories for insert to authenticated with check (user_id=(select auth.uid()) and not is_system);
create policy categories_update_own on public.categories for update to authenticated using (user_id=(select auth.uid()) and not is_system) with check (user_id=(select auth.uid()) and not is_system);
create policy categories_delete_own on public.categories for delete to authenticated using (user_id=(select auth.uid()) and not is_system);
create policy transactions_select_own on public.financial_transactions for select to authenticated using ((select auth.uid())=user_id);
create policy ledger_select_own on public.ledger_entries for select to authenticated using ((select auth.uid())=user_id);
create policy budgets_select_own on public.budgets for select to authenticated using ((select auth.uid())=user_id);
create policy budgets_insert_own on public.budgets for insert to authenticated with check ((select auth.uid())=user_id);
create policy budgets_update_own on public.budgets for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create policy budgets_delete_own on public.budgets for delete to authenticated using ((select auth.uid())=user_id);
create policy goals_select_own on public.savings_goals for select to authenticated using ((select auth.uid())=user_id);
create policy goals_insert_own on public.savings_goals for insert to authenticated with check ((select auth.uid())=user_id);
create policy goals_update_own on public.savings_goals for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create policy goals_delete_own on public.savings_goals for delete to authenticated using ((select auth.uid())=user_id);
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path='' as $$ begin insert into public.profiles(id,display_name) values(new.id,coalesce(new.raw_user_meta_data->>'display_name','')); return new; end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();
-- SECURITY GATE: authenticated users intentionally have SELECT-only access to posted transactions and ledger entries.
-- Implement a narrowly scoped SECURITY DEFINER RPC that derives auth.uid(), validates wallet ownership and currency,
-- writes transaction + ledger legs atomically, enforces idempotency and reversal rules, then grant EXECUTE only.
-- Do not add direct INSERT/UPDATE/DELETE policies to these two tables.
