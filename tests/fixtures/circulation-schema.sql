-- Synthetic PostgreSQL fixture; never run against the real library database.
create role anon nologin;
create role authenticated nologin;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
grant usage on schema auth to authenticated,anon;
grant execute on function auth.uid() to authenticated,anon;
create table public.library_app_settings(id integer primary key,app_name text not null);
insert into public.library_app_settings values (1,'Fixture');
create table public.library_member_roles(user_id uuid primary key,role text not null);
create table public.library_manager_ai_conversations(id uuid primary key default gen_random_uuid(),user_id uuid not null,title text);
alter table public.library_manager_ai_conversations enable row level security;
grant select on public.library_manager_ai_conversations to authenticated;
create policy own_conversations on public.library_manager_ai_conversations for select to authenticated using(user_id=auth.uid());
insert into public.library_manager_ai_conversations(id,user_id,title) values('22222222-2222-4222-8222-222222222222','00000000-0000-0000-0000-000000000001','Fixture conversation');
create table public.library_books(id uuid primary key default gen_random_uuid(),user_id uuid not null,record_id text not null,book_id text,barcode text not null,title text,borrower_name text,date_borrowed date,due_date date,return_date date,book_status text not null default 'Available',updated_at timestamptz not null default now(),unique(user_id,record_id));
create table public.library_loans(id uuid primary key default gen_random_uuid(),user_id uuid not null,book_record_id text not null,book_id text,barcode text,book_title text,borrower_name text not null,date_borrowed date not null,due_date date not null,return_date date,status text not null default 'Borrowed',updated_at timestamptz not null default now());
alter table public.library_app_settings enable row level security;
alter table public.library_member_roles enable row level security;
alter table public.library_books enable row level security;
alter table public.library_loans enable row level security;
grant select on public.library_member_roles to authenticated;
grant select,insert,update on public.library_books,public.library_loans to authenticated;
create policy self_role on public.library_member_roles for select to authenticated using(user_id=auth.uid());
create policy books_read on public.library_books for select to authenticated using(true);
create policy books_update on public.library_books for update to authenticated using(true) with check(true);
create policy loans_read on public.library_loans for select to authenticated using(true);
create policy loans_insert on public.library_loans for insert to authenticated with check(user_id=auth.uid());
create policy loans_update on public.library_loans for update to authenticated using(true) with check(true);
insert into public.library_member_roles values('00000000-0000-0000-0000-000000000001','user'),('00000000-0000-0000-0000-000000000002','admin');
insert into public.library_books(user_id,record_id,book_id,barcode,title) values
('00000000-0000-0000-0000-000000000002','fixture-1','B1','111','Fixture book'),
('00000000-0000-0000-0000-000000000002','fixture-2','B2','222','Rollback fixture'),
('00000000-0000-0000-0000-000000000002','fixture-3','B3','333','Concurrent fixture');
alter table public.library_loans add constraint fixture_force_failure check(borrower_name<>'FORCE FAILURE');
