create or replace function public.library_book_type_batch(p_token text)
returns table (
  user_id uuid, record_id text, updated_at timestamptz, book_type_next_attempt_at timestamptz,
  title text, authors text, barcode text, subject text
)
language plpgsql security definer
set search_path = ''
as $$
begin
  if length(coalesce(p_token, '')) <> 64 or not public.library_verify_book_type_worker(p_token) then
    raise insufficient_privilege using message = 'Unauthorized book type worker';
  end if;
  return query
    select b.user_id, b.record_id, b.updated_at, b.book_type_next_attempt_at,
      b.title::text, b.authors::text, b.barcode::text, b.subject::text
    from public.library_books b
    where (b.book_type is null or b.book_type = '' or b.book_type ilike 'unknown')
      and b.book_type_next_attempt_at <= now()
    order by b.book_type_next_attempt_at, b.record_id
    limit 12;
end;
$$;

create or replace function public.library_save_book_type_batch(p_token text, p_updates jsonb)
returns table (record_id text, book_type_state text)
language plpgsql security definer
set search_path = ''
as $$
begin
  if length(coalesce(p_token, '')) <> 64 or not public.library_verify_book_type_worker(p_token) then
    raise insufficient_privilege using message = 'Unauthorized book type worker';
  end if;
  if jsonb_typeof(p_updates) is distinct from 'array' or jsonb_array_length(p_updates) > 12 then
    raise invalid_parameter_value using message = 'Invalid classification batch';
  end if;

  return query
    update public.library_books b
    set book_type = coalesce(u.book_type, b.book_type),
        book_type_state = u.book_type_state,
        book_type_next_attempt_at = now() +
          case when u.book_type_state = 'retrying' then interval '1 day' else interval '30 days' end,
        updated_at = case when u.book_type_state = 'classified' then now() else b.updated_at end
    from jsonb_to_recordset(p_updates) as u(
      user_id uuid, record_id text, updated_at timestamptz, book_type_next_attempt_at timestamptz,
      book_type text, book_type_state text
    )
    where b.user_id = u.user_id and b.record_id = u.record_id
      and b.updated_at is not distinct from u.updated_at
      and b.book_type_next_attempt_at = u.book_type_next_attempt_at
      and b.book_type_next_attempt_at <= now()
      and (b.book_type is null or b.book_type = '' or b.book_type ilike 'unknown')
      and ((u.book_type_state = 'classified' and u.book_type in ('Fiction', 'Non-fiction', 'Reference', 'Children''s', 'Other'))
        or (u.book_type_state in ('retrying', 'unresolved') and u.book_type is null))
    returning b.record_id, b.book_type_state;
end;
$$;

revoke all on function public.library_book_type_batch(text) from public, authenticated;
revoke all on function public.library_save_book_type_batch(text, jsonb) from public, authenticated;
grant execute on function public.library_book_type_batch(text) to anon;
grant execute on function public.library_save_book_type_batch(text, jsonb) to anon;
