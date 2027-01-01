begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
insert into public.library_manager_preferences(user_id,dashboard) values(auth.uid(),'{"days":14}');
update public.library_manager_ai_conversations set title='Renamed fixture',pinned=true where id='22222222-2222-4222-8222-222222222222';
do $$ begin
 if not exists(select 1 from public.library_manager_ai_conversations where pinned and title='Renamed fixture') then raise exception 'Owner cannot update conversation';end if;
 begin
 update public.library_manager_ai_conversations set user_id='00000000-0000-0000-0000-000000000002';
 raise exception 'Owner reassignment accepted';
 exception when insufficient_privilege then null;end;
end $$;
insert into public.library_manager_ai_metrics(user_id,status,elapsed_ms,attempts) values(auth.uid(),200,100,1);
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
do $$ declare changed integer; begin
 update public.library_manager_ai_conversations set title='Unauthorized edit',pinned=false where id='22222222-2222-4222-8222-222222222222';
 get diagnostics changed=row_count;
 if changed<>0 then raise exception 'Cross-account conversation edit';end if;
 if exists(select 1 from public.library_manager_preferences) or exists(select 1 from public.library_manager_ai_metrics) then raise exception 'Cross-account disclosure'; end if;
 begin
  insert into public.library_manager_ai_metrics(user_id,status,elapsed_ms,attempts) values('00000000-0000-0000-0000-000000000001',200,1,1);
  raise exception 'Cross-account insert accepted';
 exception when insufficient_privilege then null; end;
end $$;
rollback;
