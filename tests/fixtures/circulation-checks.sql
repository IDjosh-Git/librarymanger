-- Run only after applying both prepared migrations to the disposable fixture.
do $$begin
 if (select ui_density from public.library_app_settings where id=1)<>'comfortable' then raise exception 'Wrong density default';end if;
 if (select ui_corners from public.library_app_settings where id=1)<>'rounded' then raise exception 'Wrong corners default';end if;
 begin update public.library_app_settings set ui_density='invalid';raise exception 'Invalid density accepted';exception when check_violation then null;end;
 if has_function_privilege('anon','public.library_lend_copy_atomic(text,text,date,date)','execute') then raise exception 'Anonymous execute permission';end if;
end$$;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
do $$begin
 if not public.library_lend_copy_atomic('fixture-1','Test Borrower',current_date,current_date+14) then raise exception 'Lend failed';end if;
 if (select book_status from public.library_books where record_id='fixture-1')<>'Borrowed' then raise exception 'Book not borrowed';end if;
 if (select count(*) from public.library_loans where book_record_id='fixture-1' and status='Borrowed')<>1 then raise exception 'Active loan missing';end if;
 begin perform public.library_lend_copy_atomic('fixture-1','Duplicate',current_date,current_date+14);raise exception 'Duplicate accepted' using errcode='XX000';exception when raise_exception then null;end;
 if not public.library_return_copy_atomic('fixture-1',current_date) then raise exception 'Return failed';end if;
 if (select book_status from public.library_books where record_id='fixture-1')<>'Available' or exists(select 1 from public.library_loans where book_record_id='fixture-1' and status='Borrowed') then raise exception 'Return inconsistent';end if;
 begin perform public.library_lend_copy_atomic('fixture-2','FORCE FAILURE',current_date,current_date+14);raise exception 'Expected insert failure';exception when check_violation then null;end;
 if (select book_status from public.library_books where record_id='fixture-2')<>'Available' or exists(select 1 from public.library_loans where book_record_id='fixture-2') then raise exception 'Atomic rollback failed';end if;
end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
do $$begin
 if not public.library_lend_copy_atomic('fixture-2','Admin borrower',current_date,current_date+14) then raise exception 'Admin lending failed';end if;
 if not public.library_return_copy_atomic('fixture-2',current_date) then raise exception 'Admin return failed';end if;
end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000099',false);
do $$begin
 begin perform public.library_lend_copy_atomic('fixture-2','Unverified attempt',current_date,current_date+14);raise exception 'Unverified account accepted';exception when insufficient_privilege then null;end;
 begin perform public.library_return_copy_atomic('fixture-2',current_date);raise exception 'Unverified return accepted';exception when insufficient_privilege then null;end;
end$$;
reset role;
select 'Appearance constraints, authorized circulation, duplicate prevention, role checks and rollback passed' as result;
