-- Private account preferences and bounded AI request measurements.
create table if not exists public.library_manager_preferences (
 user_id uuid primary key references public.library_member_roles(user_id) on delete cascade,
 dashboard jsonb not null default '{}'::jsonb check (jsonb_typeof(dashboard)='object' and octet_length(dashboard::text)<=512)
);
alter table public.library_manager_preferences enable row level security;
revoke all on public.library_manager_preferences from public,anon,authenticated;
grant select,insert,update on public.library_manager_preferences to authenticated;
create policy library_prefs_own on public.library_manager_preferences for all to authenticated
 using (user_id=(select auth.uid()) and exists(select 1 from public.library_member_roles r where r.user_id=(select auth.uid()) and r.role in ('admin','user')))
 with check (user_id=(select auth.uid()) and exists(select 1 from public.library_member_roles r where r.user_id=(select auth.uid()) and r.role in ('admin','user')));
alter table public.library_manager_ai_conversations add column if not exists pinned boolean not null default false;
revoke update on public.library_manager_ai_conversations from public,anon,authenticated;
grant update(title,pinned) on public.library_manager_ai_conversations to authenticated;
create policy library_ai_own_preferences_update on public.library_manager_ai_conversations for update to authenticated
 using (user_id=(select auth.uid()) and exists(select 1 from public.library_member_roles r where r.user_id=(select auth.uid()) and r.role in ('admin','user')))
 with check (user_id=(select auth.uid()) and exists(select 1 from public.library_member_roles r where r.user_id=(select auth.uid()) and r.role in ('admin','user')));
create table if not exists public.library_manager_ai_metrics (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.library_member_roles(user_id) on delete cascade,
 created_at timestamptz not null default now(),
 status smallint not null check(status between 200 and 599),
 mode text check(mode is null or length(mode)<=64),
 elapsed_ms integer not null check(elapsed_ms between 0 and 180000),
 first_delta_ms integer check(first_delta_ms between 0 and 180000),
 attempts integer not null check(attempts between 0 and 20),
 total_tokens integer check(total_tokens between 0 and 10000000)
);
alter table public.library_manager_ai_metrics enable row level security;
revoke all on public.library_manager_ai_metrics from public,anon,authenticated;
grant select,insert on public.library_manager_ai_metrics to authenticated;
create policy library_metrics_select_own on public.library_manager_ai_metrics for select to authenticated using(user_id=(select auth.uid()) and exists(select 1 from public.library_member_roles r where r.user_id=(select auth.uid()) and r.role in ('admin','user')));
create policy library_metrics_insert_own on public.library_manager_ai_metrics for insert to authenticated with check(user_id=(select auth.uid()) and exists(select 1 from public.library_member_roles r where r.user_id=(select auth.uid()) and r.role in ('admin','user')));
create index if not exists library_ai_metrics_owner_date on public.library_manager_ai_metrics(user_id,created_at desc);
