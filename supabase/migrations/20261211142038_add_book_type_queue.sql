alter table public.library_books
  add column if not exists book_type_state text not null default 'pending'
    check (book_type_state in ('pending', 'classified', 'retrying', 'unresolved')),
  add column if not exists book_type_next_attempt_at timestamptz not null default now();

create index if not exists library_books_book_type_queue_idx
  on public.library_books (book_type_next_attempt_at, record_id)
  where book_type is null or book_type = '' or book_type ilike 'unknown';

create or replace function public.library_reset_book_type_queue()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (new.title, new.authors, new.barcode, new.subject, new.book_type)
     is distinct from (old.title, old.authors, old.barcode, old.subject, old.book_type)
     and (new.book_type is null or new.book_type = '' or new.book_type ilike 'unknown') then
    new.book_type_state := 'pending';
    new.book_type_next_attempt_at := now();
  end if;
  return new;
end;
$$;

create or replace trigger library_reset_book_type_queue
  before update of title, authors, barcode, subject, book_type on public.library_books
  for each row execute function public.library_reset_book_type_queue();

-- This dedicated token only authorizes one book-type batch.
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'library_book_type_worker_token') then
    perform vault.create_secret(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
      'library_book_type_worker_token');
  end if;
end;
$$;

create or replace function public.library_verify_book_type_worker(p_token text)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from vault.decrypted_secrets
    where name = 'library_book_type_worker_token'
      and decrypted_secret = p_token
  );
$$;
revoke all on function public.library_verify_book_type_worker(text) from public, anon, authenticated;
grant execute on function public.library_verify_book_type_worker(text) to service_role;

select cron.schedule('library-book-type-classification', '*/10 * * * *', $job$
  select net.http_post(
    url := 'https://librarymanger.vercel.app/api/operations-cron',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets
        where name = 'library_book_type_worker_token'),
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  )
  where exists (
    select 1 from public.library_books
    where (book_type is null or book_type = '' or book_type ilike 'unknown')
      and book_type_next_attempt_at <= now()
  );
$job$);
