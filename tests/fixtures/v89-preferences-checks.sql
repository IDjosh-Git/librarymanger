begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
insert into public.library_manager_preferences(user_id,dashboard) values(auth.uid(),'{"days":14}');
insert into public.library_manager_ai_metrics(user_id,status,elapsed_ms,attempts) values(auth.uid(),200,100,1);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
do $$ begin
 if exists(select 1 from public.library_manager_preferences) or exists(select 1 from public.library_manager_ai_metrics) then raise exception 'Cross-account disclosure'; end if;
 begin
  insert into public.library_manager_ai_metrics(user_id,status,elapsed_ms,attempts) values('00000000-0000-0000-0000-000000000001',200,1,1);
  raise exception 'Cross-account insert accepted';
 exception when insufficient_privilege then null; end;
end $$;
rollback;
