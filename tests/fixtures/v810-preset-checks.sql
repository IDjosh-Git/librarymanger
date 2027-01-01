begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
insert into public.library_manager_preferences(user_id,dashboard) values(auth.uid(),'{"days":30}');
insert into public.library_manager_preferences(user_id,inventory_presets) values(auth.uid(),'[{"name":"Fixture"}]') on conflict(user_id) do update set inventory_presets=excluded.inventory_presets;
do $$ begin if not exists(select 1 from public.library_manager_preferences where dashboard->>'days'='30' and inventory_presets->0->>'name'='Fixture') then raise exception 'Dashboard preferences overwritten';end if;end $$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
do $$ begin if exists(select 1 from public.library_manager_preferences where user_id='00000000-0000-0000-0000-000000000001') then raise exception 'Cross-account preset disclosure';end if;end $$;
rollback;