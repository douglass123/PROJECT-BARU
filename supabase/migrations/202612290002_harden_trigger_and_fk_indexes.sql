-- Harden the signup trigger function and cover foreign-key lookup paths.
-- Trigger invocation does not require clients to have EXECUTE on the trigger function.
revoke all on function public.handle_new_user() from public, anon, authenticated;

create index if not exists categories_user_id_idx on public.categories(user_id);
create index if not exists budgets_category_id_idx on public.budgets(category_id);
create index if not exists transactions_category_id_idx on public.financial_transactions(category_id);
create index if not exists transactions_destination_wallet_id_idx on public.financial_transactions(destination_wallet_id);
create index if not exists transactions_source_wallet_id_idx on public.financial_transactions(source_wallet_id);
create index if not exists ledger_wallet_id_idx on public.ledger_entries(wallet_id);
