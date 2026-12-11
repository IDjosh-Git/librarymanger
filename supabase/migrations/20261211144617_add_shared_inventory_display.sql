create table public.library_inventory_display (
  id integer primary key default 1 check (id = 1),
  visible_columns text[] not null default array['Title','Authors','Shelf','Available Copies','On Loan','Actions'],
  revision bigint not null default 0,
  check (visible_columns @> array['Title','Actions'])
);

insert into public.library_inventory_display default values;
alter table public.library_inventory_display enable row level security;
revoke all on public.library_inventory_display from anon, authenticated;
grant select on public.library_inventory_display to authenticated;

create policy "Inventory administrators read shared display"
  on public.library_inventory_display for select to authenticated
  using (exists (
    select 1 from public.library_member_roles r
    where r.user_id = (select auth.uid()) and r.role = 'admin'
  ));

create function public.library_update_inventory_display(p_column text, p_visible boolean)
returns public.library_inventory_display
language plpgsql security definer
set search_path = ''
as $$
declare
  layout public.library_inventory_display;
begin
  if not exists (
    select 1 from public.library_member_roles r
    where r.user_id = (select auth.uid()) and r.role = 'admin'
  ) then
    raise insufficient_privilege using message = 'Inventory administration access required.';
  end if;
  if p_column is not null and (
    p_visible is null or p_column not in (
      'No.', 'ISBN / Barcode', 'Authors', 'Book type', 'Subject / genre', 'Edition',
      'Condition', 'Acquisition', 'Available Copies', 'On Loan', 'Status', 'Shelf'
    )
  ) then
    raise invalid_parameter_value using message = 'Invalid inventory column.';
  end if;

  update public.library_inventory_display
  set visible_columns = case
    when p_column is null then array['Title','Authors','Shelf','Available Copies','On Loan','Actions']
    when not p_visible then array_remove(visible_columns,p_column)
    when p_column = any(visible_columns) then visible_columns
    else array_append(visible_columns,p_column)
  end,
  revision = revision + 1
  where id = 1
  returning * into layout;

  return layout;
end;
$$;

revoke all on function public.library_update_inventory_display(text,boolean) from public, anon;
grant execute on function public.library_update_inventory_display(text,boolean) to authenticated;

alter publication supabase_realtime add table public.library_inventory_display;
