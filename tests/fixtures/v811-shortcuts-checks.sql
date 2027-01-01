begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
insert into public.library_manager_preferences(user_id,dashboard,inventory_presets) values(auth.uid(),'{"days":14}','[{"name":"Test"}]');
insert into public.library_manager_preferences(user_id,search_shortcuts) values(auth.uid(),'{"recent":["Test"],"favorites":["lend"]}') on conflict(user_id) do update set search_shortcuts=excluded.search_shortcuts;
do $$ begin if not exists(select 1 from public.library_manager_preferences where dashboard->>'days'='14' and inventory_presets->0->>'name'='Test' and search_shortcuts->'recent'->>0='Test') then raise exception 'Preferences overwritten';end if;end $$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
do $$ begin if exists(select 1 from public.library_manager_preferences where search_shortcuts is not null) then raise exception 'Cross-account search history disclosure';end if;end $$;
rollback;