-- Retain the original recovery journal identifier for new image scans; leave legacy/manual records null.
alter table public.library_books add column if not exists scan_session_id text;
create index if not exists library_books_scan_session_idx on public.library_books(scan_session_id) where scan_session_id is not null;
-- Additive RPCs. Keep existing member cancellation and public current-week lookup unchanged.
create or replace function public.library_admin_close_reservation(p_id uuid,p_expected text,p_target text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.library_member_roles r where r.user_id=(select auth.uid()) and r.role='admin') then raise exception 'Administrator access required' using errcode='42501'; end if;
 if p_expected is null or p_target is null or p_expected not in ('waiting','notified') or p_target not in ('cancelled','expired') then raise exception 'Invalid transition' using errcode='22023'; end if;
 update public.library_reservations set status=p_target where id=p_id and status=p_expected;
 return found;
end;$$;
revoke all on function public.library_admin_close_reservation(uuid,text,text) from public,anon;
grant execute on function public.library_admin_close_reservation(uuid,text,text) to authenticated;
create or replace function public.library_admin_attendance_analytics(p_from date default null,p_to date default null,p_status text default 'all',p_query text default '')
returns jsonb language plpgsql stable set search_path='' as $$
declare q text:=btrim(coalesce(p_query,'')); result jsonb;
begin
 if not exists(select 1 from public.library_member_roles r where r.user_id=(select auth.uid()) and r.role='admin') then raise exception 'Administrator access required' using errcode='42501';end if;
 if p_from is not null and p_to is not null and p_from>p_to then raise exception 'Invalid date range' using errcode='22023';end if;
 if coalesce(p_status,'all') not in ('all','open','completed') then raise exception 'Invalid attendance filter' using errcode='22023';end if;
 with matching as materialized (
  select v.id,v.checked_in_at,v.checked_out_at,v.completed from public.library_daily_visits v
  where (p_from is null or v.checked_in_at >= (p_from::timestamp at time zone 'Africa/Lagos'))
  and (p_to is null or v.checked_in_at < ((p_to+1)::timestamp at time zone 'Africa/Lagos'))
  and (coalesce(p_status,'all')='all' or (p_status='open' and not v.completed) or (p_status='completed' and v.completed))
  and (q='' or v.visitor_name ilike '%'||q||'%' or v.visitor_email ilike '%'||q||'%' or exists(select 1 from public.library_visit_books b where b.visit_id=v.id and b.book_title ilike '%'||q||'%'))
 ),daily as (select (checked_in_at at time zone 'Africa/Lagos')::date as visit_day,count(*) as visits from matching group by 1),
 recent as (select * from daily order by visit_day desc limit 31)
 select jsonb_build_object('average_minutes',(select avg(extract(epoch from checked_out_at-checked_in_at)/60) from matching where completed and checked_out_at>=checked_in_at),'reading_entries',(select count(*) from public.library_visit_books b join matching v on v.id=b.visit_id),'peak_hour',(select extract(hour from checked_in_at at time zone 'Africa/Lagos')::integer from matching group by 1 order by count(*) desc,1 limit 1),'peak_day',(select visit_day from daily order by visits desc,visit_day desc limit 1),'days',coalesce((select jsonb_agg(jsonb_build_object('day',visit_day,'visits',visits) order by visit_day) from recent),'[]'::jsonb)) into result;
 return result;
end;$$;
revoke all on function public.library_admin_attendance_analytics(date,date,text,text) from public,anon;
grant execute on function public.library_admin_attendance_analytics(date,date,text,text) to authenticated;
create or replace function public.library_public_weekly_archive()
returns table(week_start date,title text,authors text,why_selected text,selection_source text)
language sql stable security definer set search_path='' as $$
 select w.week_start,w.title,w.authors,w.why_selected,w.selection_source
 from public.library_ai_weekly_picks w
 where w.week_start < date_trunc('week',now() at time zone 'UTC')::date
 and w.selection_source in ('ai','automatic')
 order by w.week_start desc limit 24;
$$;
revoke all on function public.library_public_weekly_archive() from public;
grant execute on function public.library_public_weekly_archive() to anon,authenticated;
