select vault.create_secret(
  replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  'library_weekly_pick_worker_token'
)
where not exists (select 1 from vault.secrets where name = 'library_weekly_pick_worker_token');

create function public.library_weekly_worker_context(p_token text)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  week date := date_trunc('week', now() at time zone 'UTC')::date;
  existing jsonb;
begin
  if length(coalesce(p_token,'')) <> 64 or not exists (
    select 1 from vault.decrypted_secrets
    where name = 'library_weekly_pick_worker_token' and decrypted_secret = p_token
  ) then
    raise insufficient_privilege using message = 'Unauthorized weekly worker.';
  end if;

  select to_jsonb(w) into existing from public.library_ai_weekly_picks w where w.week_start = week;
  if existing is not null then return jsonb_build_object('week',week,'existing',existing); end if;

  return jsonb_build_object(
    'week',week,
    'inventory',coalesce((select jsonb_agg(to_jsonb(b)) from (
      select record_id,title,authors,barcode,subject,publication_year,shelf_location,book_status
      from public.library_books
      where nullif(btrim(title),'') is not null
      order by created_at desc nulls last, record_id
      limit 6000
    ) b),'[]'::jsonb),
    'recent',coalesce((select jsonb_agg(to_jsonb(w)) from (
      select title,authors from public.library_ai_weekly_picks
      where week_start < week order by week_start desc limit 8
    ) w),'[]'::jsonb)
  );
end;
$$;

create function public.library_weekly_worker_publish(p_token text, p_pick jsonb)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  week date := date_trunc('week', now() at time zone 'UTC')::date;
  pick public.library_ai_weekly_picks;
  inserted boolean;
begin
  if length(coalesce(p_token,'')) <> 64 or not exists (
    select 1 from vault.decrypted_secrets
    where name = 'library_weekly_pick_worker_token' and decrypted_secret = p_token
  ) then
    raise insufficient_privilege using message = 'Unauthorized weekly worker.';
  end if;

  pick := jsonb_populate_record(null::public.library_ai_weekly_picks,p_pick);
  if pick.week_start is distinct from week
    or coalesce(pick.selection_source,'') not in ('ai','automatic')
    or not exists (select 1 from public.library_books where record_id = pick.inventory_record_id)
  then
    raise invalid_parameter_value using message = 'Invalid weekly pick.';
  end if;

  insert into public.library_ai_weekly_picks (
    week_start,inventory_record_id,title,authors,isbn,why_selected,reading_hook,
    ideal_for,discussion_question,cover_url,shelf,selection_source,provider
  ) values (
    week,pick.inventory_record_id,pick.title,pick.authors,pick.isbn,pick.why_selected,pick.reading_hook,
    pick.ideal_for,pick.discussion_question,pick.cover_url,pick.shelf,pick.selection_source,pick.provider
  )
  on conflict (week_start) do nothing;
  inserted := found;

  select w.* into strict pick from public.library_ai_weekly_picks w where w.week_start = week;
  return jsonb_build_object('inserted',inserted,'pick',to_jsonb(pick));
end;
$$;

revoke all on function public.library_weekly_worker_context(text) from public, authenticated;
revoke all on function public.library_weekly_worker_publish(text,jsonb) from public, authenticated;
grant execute on function public.library_weekly_worker_context(text) to anon;
grant execute on function public.library_weekly_worker_publish(text,jsonb) to anon;

-- Monday selection, with a daily retry only when no weekly row was saved.
select cron.schedule('library-ai-weekly-pick','0 2 * * *',$job$
  select net.http_post(
    url := 'https://librarymanger.vercel.app/api/weekly-pick',
    headers := jsonb_build_object(
      'x-library-weekly-worker',(select decrypted_secret from vault.decrypted_secrets
        where name = 'library_weekly_pick_worker_token'),
      'Content-Type','application/json'
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 40000
  )
  where not exists (
    select 1 from public.library_ai_weekly_picks
    where week_start = date_trunc('week',now() at time zone 'UTC')::date
  );
$job$);

create or replace function public.library_public_weekly_spotlight_v2()
returns table(title text, authors text, isbn text, description text, cover_url text, shelf text,
  published_at timestamptz, selection_source text, why_selected text, reading_hook text,
  ideal_for text, discussion_question text, week_start date)
language sql stable security definer
set search_path = ''
as $$
  with current_week as (select date_trunc('week',now() at time zone 'UTC')::date as start),
  choices as (
    select case w.selection_source when 'ai' then 1 else 3 end as priority,
      w.title,w.authors,w.isbn,w.why_selected as description,w.cover_url,w.shelf,
      w.selected_at as published_at,w.selection_source,w.why_selected,
      w.reading_hook,w.ideal_for,w.discussion_question,w.week_start
    from public.library_ai_weekly_picks w cross join current_week c
    where w.week_start = c.start and w.selection_source in ('ai','automatic')
    union all
    select 2,f.title::text,f.authors::text,f.isbn::text,f.description::text,f.cover_url::text,
      f.shelf::text,f.published_at,'manual',f.description::text,'','','',c.start
    from public.library_featured_books f cross join current_week c
    where f.id = 1 and f.published_at >= (c.start::timestamp at time zone 'UTC')
    union all
    select 4,p.title::text,p.authors::text,p.isbn::text,p.description::text,p.cover_url::text,
      p.shelf::text,p.published_at,p.selection_source::text,p.description::text,'','','',c.start
    from public.library_public_featured_book() p cross join current_week c
  )
  select c.title,c.authors,c.isbn,c.description,c.cover_url,c.shelf,c.published_at,c.selection_source,
    c.why_selected,c.reading_hook,c.ideal_for,c.discussion_question,c.week_start
  from choices c
  order by c.priority
  limit 1;
$$;
