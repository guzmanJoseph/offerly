-- Optional experiment. Install only after testing signup in a disposable project.
begin;
alter table public.offerly_entitlements add column bonus_until timestamptz;
create table public.offerly_invites (
  inviter uuid primary key references auth.users on delete cascade,
  code uuid not null unique default gen_random_uuid(),
  rewards integer not null default 0 check(rewards between 0 and 4)
);
create table public.offerly_referrals (
  invitee uuid primary key references auth.users on delete cascade,
  inviter uuid not null references public.offerly_invites on delete cascade,
  rewarded_at timestamptz,
  check (invitee<>inviter)
);
alter table public.offerly_invites enable row level security;
alter table public.offerly_referrals enable row level security;
revoke all on public.offerly_invites,public.offerly_referrals from public,anon,authenticated;
grant select on public.offerly_invites to authenticated;
create policy own_invite on public.offerly_invites for select to authenticated using(inviter=(select auth.uid()));

create function public.offerly_invitation() returns uuid language plpgsql security definer set search_path='' as $$
declare link uuid;
begin
  if not exists(select 1 from auth.users where id=auth.uid() and email_confirmed_at is not null) then return null; end if;
  insert into public.offerly_invites(inviter) values(auth.uid()) on conflict do nothing;
  select code into link from public.offerly_invites where inviter=auth.uid();
  return link;
end $$;
revoke all on function public.offerly_invitation() from public,anon;
grant execute on function public.offerly_invitation() to authenticated;

-- Freeze attribution at account creation. Later metadata edits cannot attach a referral.
create function public.offerly_attribute_invite() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if new.raw_user_meta_data->>'offerly_invite' is not null then
    insert into public.offerly_referrals(invitee,inviter)
      select new.id,inviter from public.offerly_invites
      where code::text=new.raw_user_meta_data->>'offerly_invite' and inviter<>new.id
      on conflict do nothing;
  end if;
  return new;
end $$;
create function public.offerly_reward_invite() returns trigger language plpgsql security definer set search_path='' as $$
declare sponsor uuid;
begin
  if new.stage<>'Applied' then return new; end if;
  select inviter into sponsor from public.offerly_referrals
    where invitee=new.user_id and rewarded_at is null for update;
  if not found then return new; end if;
  if not exists(select 1 from auth.users a join auth.users b on b.id=sponsor
      where a.id=new.user_id and a.email_confirmed_at is not null and b.email_confirmed_at is not null
      and lower(a.email)<>lower(b.email)) then return new; end if;
  update public.offerly_invites set rewards=rewards+1 where inviter=sponsor and rewards<4;
  if not found then return new; end if;
  update public.offerly_referrals set rewarded_at=now() where invitee=new.user_id;
  insert into public.offerly_entitlements as e(user_id,pro_until,bonus_until)
    values(sponsor,'epoch',now()+interval '7 days')
    on conflict(user_id) do update set bonus_until=greatest(now(),e.pro_until,e.bonus_until)+interval '7 days';
  return new;
end $$;
revoke all on function public.offerly_attribute_invite(), public.offerly_reward_invite() from public,anon,authenticated;
create trigger offerly_attribute after insert on auth.users for each row execute function public.offerly_attribute_invite();
create trigger offerly_reward after insert on public.offerly_stage_events for each row execute function public.offerly_reward_invite();
create or replace function public.offerly_reserve_generation(pro_only boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
  pro boolean;
  allowance integer;
begin
  if owner_id is null or pro_only is null then return false; end if;
  select exists(select 1 from public.offerly_entitlements where user_id=owner_id and greatest(pro_until,bonus_until)>now()) into pro;
  if pro_only and not pro then return false; end if;
  select generations into allowance from public.offerly_plans where name=case when pro then 'pro' else 'free' end;
  if coalesce(allowance,0)<1 then return false; end if;
  insert into public.offerly_usage as u(user_id,period,generations)
  values(owner_id,date_trunc('month',now() at time zone 'UTC')::date,1)
  on conflict (user_id,period) do update set generations=u.generations+1
  where u.generations<allowance;
  return found;
end $$;
commit;
