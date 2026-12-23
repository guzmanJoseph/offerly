begin;
create table public.offerly_outreach (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  application_id text not null, contact_id text not null,
  contacted_at timestamptz, replied_at timestamptz, interviewed_at timestamptz,
  remind_on date, stopped boolean not null default false,
  primary key(user_id,application_id,contact_id),
  check ((not stopped and replied_at is null) or remind_on is null)
);
alter table public.offerly_outreach enable row level security;
revoke all on public.offerly_outreach from public,anon,authenticated;
grant select,insert,update,delete on public.offerly_outreach to authenticated;
create policy own_outreach on public.offerly_outreach for all to authenticated
using (user_id=(select auth.uid())) with check (
  user_id=(select auth.uid()) and
  exists(select 1 from public.applications a where a.id::text=offerly_outreach.application_id and a.user_id=(select auth.uid())
    and (offerly_outreach.remind_on is null or a.status::text not in ('Rejected','Withdrawn'))) and
  exists(select 1 from public.contacts c where c.id::text=offerly_outreach.contact_id and c.user_id=(select auth.uid())
    and (offerly_outreach.remind_on is null or c.status::text is distinct from 'Archived'))
);
create function public.offerly_stop_outreach() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if tg_table_name='applications' then
    if tg_op='DELETE' then
      delete from public.offerly_outreach where user_id=old.user_id and application_id=old.id::text;
    elsif new.status::text in ('Rejected','Withdrawn') then
      update public.offerly_outreach set stopped=true,remind_on=null where user_id=new.user_id and application_id=new.id::text;
    end if;
  elsif tg_op='DELETE' then
    delete from public.offerly_outreach where user_id=old.user_id and contact_id=old.id::text;
  elsif new.status::text='Archived' then
    update public.offerly_outreach set stopped=true,remind_on=null where user_id=new.user_id and contact_id=new.id::text;
  end if;
  return null;
end $$;
revoke all on function public.offerly_stop_outreach() from public,anon,authenticated;
create trigger offerly_stop_application after delete or update of status on public.applications
for each row execute function public.offerly_stop_outreach();
create trigger offerly_stop_contact after delete or update of status on public.contacts
for each row execute function public.offerly_stop_outreach();
commit;
