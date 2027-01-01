begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
do $$begin
 begin perform public.library_admin_close_reservation('00000000-0000-0000-0000-000000000013','waiting','cancelled');raise exception 'Unauthorized transition succeeded';exception when insufficient_privilege then null;end;
 begin perform public.library_admin_attendance_analytics();raise exception 'Unauthorized analytics succeeded';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
do $$declare result jsonb;begin
 if not public.library_admin_close_reservation('00000000-0000-0000-0000-000000000013','waiting','cancelled') then raise exception 'Expected transition failed';end if;
 if public.library_admin_close_reservation('00000000-0000-0000-0000-000000000013','waiting','expired') then raise exception 'Stale transition succeeded';end if;
 result:=public.library_admin_attendance_analytics('2026-12-01','2026-12-01','all','');
 if (result->>'average_minutes')::numeric is distinct from 60 or (result->'days'->0->>'visits')::integer is distinct from 2 or (result->>'peak_hour')::integer is distinct from 9 or (result->>'reading_entries')::integer is distinct from 0 then raise exception 'Attendance aggregate incorrect: %',result;end if;
end$$;
reset role;
set local role anon;
do $$begin if (select count(*) from public.library_public_weekly_archive())<>1 then raise exception 'Public archive includes future/invalid records';end if;end$$;
rollback;
