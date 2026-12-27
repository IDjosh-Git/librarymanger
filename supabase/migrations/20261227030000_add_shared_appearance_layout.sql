-- Shared appearance layout settings. Existing installations retain the current defaults.
alter table public.library_app_settings
  add column if not exists ui_density text not null default 'comfortable',
  add column if not exists ui_corners text not null default 'rounded';
do $$
begin
  if not exists(select 1 from pg_constraint where conrelid='public.library_app_settings'::regclass and conname='library_app_settings_ui_density_check') then
    alter table public.library_app_settings add constraint library_app_settings_ui_density_check check(ui_density in ('compact','comfortable','spacious'));
  end if;
  if not exists(select 1 from pg_constraint where conrelid='public.library_app_settings'::regclass and conname='library_app_settings_ui_corners_check') then
    alter table public.library_app_settings add constraint library_app_settings_ui_corners_check check(ui_corners in ('soft','rounded','pill'));
  end if;
end $$;
