-- Cover the optional receipt-to-posted-transaction foreign key.
create index if not exists receipt_documents_posted_transaction_idx
 on public.receipt_documents(posted_transaction_id)
 where posted_transaction_id is not null;
