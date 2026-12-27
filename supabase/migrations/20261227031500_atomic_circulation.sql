-- Transactional circulation. Validate in an isolated database before applying to production.
-- The app already treats record_id as a globally unique physical copy identifier.
create unique index if not exists library_books_record_id_global_uidx on public.library_books(record_id);
create unique index if not exists library_loans_one_active_copy_uidx on public.library_loans(book_record_id) where status='Borrowed';

create or replace function public.library_lend_copy_atomic(p_record_id text,p_borrower text,p_borrowed date,p_due date)
returns boolean
language plpgsql security invoker set search_path=''
as $$
declare
 v_actor uuid:=auth.uid();
 v_book public.library_books%rowtype;
begin
 if v_actor is null or not exists(select 1 from public.library_member_roles r where r.user_id=v_actor and r.role in ('user','admin')) then
  raise exception 'Verified library account required' using errcode='42501';
 end if;
 if p_record_id is null or nullif(btrim(p_borrower),'') is null or p_borrowed is null or p_due is null
    or p_due<p_borrowed or p_borrowed>(now() at time zone 'Africa/Lagos')::date then
  raise exception 'Invalid loan details' using errcode='22023';
 end if;
 select * into strict v_book from public.library_books where record_id=p_record_id for update;
 if v_book.book_status<>'Available' or exists(select 1 from public.library_loans where book_record_id=p_record_id and status='Borrowed') then
  raise exception 'This copy is not available' using errcode='P0001';
 end if;
 update public.library_books set borrower_name=btrim(p_borrower),date_borrowed=p_borrowed,due_date=p_due,return_date=null,book_status='Borrowed',updated_at=now()
 where id=v_book.id and book_status='Available';
 if not found then raise exception 'Unable to update copy'; end if;
 insert into public.library_loans(user_id,book_record_id,book_id,barcode,book_title,borrower_name,date_borrowed,due_date,status)
 values(v_actor,v_book.record_id,v_book.book_id,v_book.barcode,v_book.title,btrim(p_borrower),p_borrowed,p_due,'Borrowed');
 return true;
end;
$$;

create or replace function public.library_return_copy_atomic(p_record_id text,p_return_date date)
returns boolean
language plpgsql security invoker set search_path=''
as $$
declare
 v_actor uuid:=auth.uid();
 v_book public.library_books%rowtype;
 v_loan public.library_loans%rowtype;
begin
 if v_actor is null or not exists(select 1 from public.library_member_roles r where r.user_id=v_actor and r.role in ('user','admin')) then
  raise exception 'Verified library account required' using errcode='42501';
 end if;
 if p_record_id is null or p_return_date is null or p_return_date>(now() at time zone 'Africa/Lagos')::date then
  raise exception 'Invalid return date' using errcode='22023';
 end if;
 -- Lock in the same order as lending to avoid competing updates.
 select * into strict v_book from public.library_books where record_id=p_record_id for update;
 if v_book.book_status<>'Borrowed' then raise exception 'This copy is not on loan'; end if;
 select * into strict v_loan from public.library_loans where book_record_id=p_record_id and status='Borrowed' for update;
 if p_return_date<v_loan.date_borrowed then raise exception 'Return date cannot be before the borrowed date' using errcode='22023'; end if;
 update public.library_loans set return_date=p_return_date,status='Returned',updated_at=now() where id=v_loan.id and status='Borrowed';
 if not found then raise exception 'Unable to update loan'; end if;
 update public.library_books set borrower_name=null,date_borrowed=null,due_date=null,return_date=p_return_date,book_status='Available',updated_at=now()
 where id=v_book.id and book_status='Borrowed';
 if not found then raise exception 'Unable to update copy'; end if;
 return true;
end;
$$;
revoke execute on function public.library_lend_copy_atomic(text,text,date,date) from public,anon;
revoke execute on function public.library_return_copy_atomic(text,date) from public,anon;
grant execute on function public.library_lend_copy_atomic(text,text,date,date) to authenticated;
grant execute on function public.library_return_copy_atomic(text,date) to authenticated;
