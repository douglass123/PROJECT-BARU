-- Phase 9: private receipt inbox and storage policies.
create index if not exists savings_goal_allocations_goal_fk_idx
 on public.savings_goal_allocation_entries(goal_id);
create index if not exists savings_goal_allocations_wallet_fk_idx
 on public.savings_goal_allocation_entries(wallet_id);

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('receipts','receipts',false,5242880,array['image/jpeg','image/png','image/webp','application/pdf']);

create table public.receipt_documents (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 storage_path text not null unique,
 original_filename text not null check(length(original_filename) between 1 and 255),
 content_type text not null check(content_type in ('image/jpeg','image/png','image/webp','application/pdf')),
 file_size_bytes integer not null check(file_size_bytes between 1 and 5242880),
 status text not null default 'uploaded' check(status in ('uploaded','reviewed','posted','archived')),
 merchant_name text check(merchant_name is null or length(merchant_name)<=150),
 receipt_date date,
 currency text check(currency is null or currency in ('IDR','JPY','USD')),
 total_minor bigint check(total_minor is null or total_minor>0),
 posted_transaction_id uuid references public.financial_transactions(id) on delete set null,
 reviewed_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check ((status<>'posted') or posted_transaction_id is not null)
);
create index receipt_documents_user_created_idx on public.receipt_documents(user_id,created_at desc);
alter table public.receipt_documents enable row level security;
create policy receipt_documents_select_own on public.receipt_documents for select to authenticated using ((select auth.uid())=user_id);
create policy receipt_documents_insert_own on public.receipt_documents for insert to authenticated with check ((select auth.uid())=user_id);
create policy receipt_documents_update_own on public.receipt_documents for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create policy receipt_documents_delete_own on public.receipt_documents for delete to authenticated using ((select auth.uid())=user_id);
revoke all on table public.receipt_documents from public,anon,authenticated;
grant select,insert,update,delete on table public.receipt_documents to authenticated;

create policy receipt_objects_upload_own on storage.objects
 for insert to authenticated
 with check (
  bucket_id='receipts'
  and (storage.foldername(name))[1]=(select auth.uid()::text)
 );
create policy receipt_objects_read_own on storage.objects
 for select to authenticated
 using (bucket_id='receipts' and owner_id=(select auth.uid()::text));
create policy receipt_objects_delete_own on storage.objects
 for delete to authenticated
 using (bucket_id='receipts' and owner_id=(select auth.uid()::text));

notify pgrst,'reload schema';
