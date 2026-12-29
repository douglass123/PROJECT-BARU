-- Client roles may read posted journals but cannot mutate them directly.
-- The authenticated SECURITY DEFINER RPC is the only supported write path.
revoke insert, update, delete, truncate, references, trigger
  on table public.financial_transactions from public, anon, authenticated;
revoke insert, update, delete, truncate, references, trigger
  on table public.ledger_entries from public, anon, authenticated;
grant select on table public.financial_transactions to authenticated;
grant select on table public.ledger_entries to authenticated;
