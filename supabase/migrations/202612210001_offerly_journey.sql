begin;
create table public.offerly_stage_events (
  sequence bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  application_id text not null,
  stage text not null,
  recorded_at timestamptz not null default now()
);
create index on public.offerly_stage_events(user_id,sequence);
alter table public.offerly_stage_events enable row level security;
revoke all on public.offerly_stage_events from public, anon, authenticated;
grant select on public.offerly_stage_events to authenticated;
create policy read_own_steps on public.offerly_stage_events for select to authenticated
  using (user_id = (select auth.uid()));

create function public.offerly_record_stage() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    delete from public.offerly_stage_events where user_id=old.user_id and application_id=old.id::text;
    return old;
  end if;
  if tg_op = 'UPDATE' and old.status is not distinct from new.status then return new; end if;
  if new.status is not null and new.status::text not in ('Saved','Draft') then
    insert into public.offerly_stage_events(user_id,application_id,stage)
    values(new.user_id,new.id::text,new.status::text);
  end if;
  return new;
end $$;
revoke all on function public.offerly_record_stage() from public,anon,authenticated;
create trigger offerly_stage_change after insert or update of status or delete on public.applications
for each row execute function public.offerly_record_stage();

create table public.offerly_plans (
  name text primary key, generations integer not null check(generations>=0),
  reveals integer not null check(reveals>=0), monthly_usd integer not null check(monthly_usd>=0)
);
insert into public.offerly_plans values ('free',5,3,0),('pro',100,20,9);
create table public.offerly_entitlements (
  user_id uuid primary key references auth.users on delete cascade,
  pro_until timestamptz not null
);
create table public.offerly_usage (
  user_id uuid references auth.users on delete cascade,
  period date not null, generations integer not null default 0,
  primary key(user_id,period)
);
alter table public.offerly_usage enable row level security;
alter table public.offerly_entitlements enable row level security;
alter table public.offerly_plans enable row level security;
revoke all on public.offerly_usage,public.offerly_entitlements,public.offerly_plans from public,anon,authenticated;

-- Reserve before calling the model. A failed upstream request still consumes a slot.
create function public.offerly_reserve_generation(pro_only boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
  pro boolean;
  allowance integer;
begin
  if owner_id is null or pro_only is null then return false; end if;
  select exists(select 1 from public.offerly_entitlements where user_id=owner_id and pro_until>now()) into pro;
  if pro_only and not pro then return false; end if;
  select generations into allowance from public.offerly_plans where name=case when pro then 'pro' else 'free' end;
  if coalesce(allowance,0)<1 then return false; end if;
  insert into public.offerly_usage as u(user_id,period,generations)
  values(owner_id,date_trunc('month',now() at time zone 'UTC')::date,1)
  on conflict (user_id,period) do update set generations=u.generations+1
  where u.generations<allowance;
  return found;
end $$;
revoke all on function public.offerly_reserve_generation(boolean) from public,anon;
grant execute on function public.offerly_reserve_generation(boolean) to authenticated;
commit;
