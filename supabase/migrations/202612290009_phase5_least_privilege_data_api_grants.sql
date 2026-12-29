-- Least-privilege Data API grants for UANG KAS user-owned tables.
-- RLS remains enabled; grants are an independent first authorization layer.
revoke all privileges on table
 public.profiles,
 public.wallets,
 public.categories,
 public.financial_transactions,
 public.ledger_entries,
 public.budgets,
 public.savings_goals
from anon;

revoke all privileges on table
 public.profiles,
 public.wallets,
 public.categories,
 public.financial_transactions,
 public.ledger_entries,
 public.budgets,
 public.savings_goals
from authenticated;

grant select, insert, update on table public.profiles to authenticated;
grant select, insert, update, delete on table public.wallets to authenticated;
grant select, insert, update, delete on table public.categories to authenticated;
grant select on table public.financial_transactions to authenticated;
grant select on table public.ledger_entries to authenticated;
grant select, insert, update, delete on table public.budgets to authenticated;
grant select, insert, update, delete on table public.savings_goals to authenticated;

notify pgrst, 'reload schema';
