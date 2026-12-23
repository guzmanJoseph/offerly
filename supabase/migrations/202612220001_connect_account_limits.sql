begin;
-- Resolve the account once and bind the exception to the immutable user ID.
create table public.connect_unlimited_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.connect_unlimited_accounts enable row level security;
revoke all on public.connect_unlimited_accounts from public, anon, authenticated;


create or replace function public.connect_reserve(owner_id uuid, operation text, dedup text, search_cap integer,
 global_cap integer, user_cap integer, draft_cap integer)
returns uuid language plpgsql security definer set search_path='' as $$
declare
 month_key date:=date_trunc('month',now() at time zone 'UTC')::date;
 pro boolean; unlimited boolean; allowance integer; slot uuid;
 spent numeric; owner_spent numeric;
 cost numeric:=case when operation='fullsearch' then 0.25 when operation='reveal' then 1 else 0 end;
begin
 perform pg_advisory_xact_lock(828452010);
 select exists(select 1 from public.connect_unlimited_accounts where user_id=owner_id) into unlimited;
 select exists(select 1 from public.offerly_entitlements where user_id=owner_id and pro_until>now()) into pro;
 if operation='draft' and unlimited then
   insert into public.offerly_usage as u(user_id,period,generations) values(owner_id,month_key,1)
   on conflict(user_id,period) do update set generations=u.generations+1;
 elsif operation='draft' then
   select generations into allowance from public.offerly_plans where name=case when pro then 'pro' else 'free' end;
   if coalesce(allowance,0)<1 or (select count(*) from public.connect_meter where period=month_key and kind='draft'
     and user_id not in (select user_id from public.connect_unlimited_accounts))>=draft_cap then return null; end if;
   insert into public.offerly_usage as u(user_id,period,generations) values(owner_id,month_key,1)
   on conflict(user_id,period) do update set generations=u.generations+1 where u.generations<allowance;
   if not found then return null; end if;
 elsif unlimited then
   if exists(select 1 from public.connect_meter where state='blocked') then return null; end if;
 else
   if exists(select 1 from public.connect_meter where state='blocked') then return null; end if;
   select reveals into allowance from public.offerly_plans where name=case when pro then 'pro' else 'free' end;
   select coalesce(sum(coalesce(actual,reserved)),0),
          coalesce(sum(coalesce(actual,reserved)) filter(where user_id=owner_id),0)
     into spent,owner_spent from public.connect_meter
     where period=month_key and kind in ('reveal','fullsearch')
       and user_id not in (select user_id from public.connect_unlimited_accounts);
   if coalesce(allowance,0)<1 or spent>=global_cap or owner_spent>=least(allowance,user_cap)
      or spent+cost>global_cap or owner_spent+cost>least(allowance,user_cap)
      then return null; end if;
   if (select count(*) from public.connect_meter where user_id=owner_id and period=month_key and kind=operation)
      >=(case when operation in ('search','fullsearch') then search_cap else least(allowance,user_cap) end) then return null; end if;
 end if;
 insert into public.connect_meter(user_id,period,kind,request_key,reserved)
 values(owner_id,month_key,operation,dedup,cost)
 on conflict do nothing returning id into slot;
 return slot;
end $$;

create or replace function public.offerly_reserve_generation(pro_only boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
  pro boolean;
  allowance integer;
begin
  if owner_id is null or pro_only is null then return false; end if;
  select exists(select 1 from public.offerly_entitlements where user_id=owner_id and pro_until>now()) into pro;
  if pro_only and not pro then return false; end if;
  if exists(select 1 from public.connect_unlimited_accounts where user_id=owner_id) then
    insert into public.offerly_usage as u(user_id,period,generations)
    values(owner_id,date_trunc('month',now() at time zone 'UTC')::date,1)
    on conflict (user_id,period) do update set generations=u.generations+1;
    return true;
  end if;
  select generations into allowance from public.offerly_plans where name=case when pro then 'pro' else 'free' end;
  if coalesce(allowance,0)<1 then return false; end if;
  insert into public.offerly_usage as u(user_id,period,generations)
  values(owner_id,date_trunc('month',now() at time zone 'UTC')::date,1)
  on conflict (user_id,period) do update set generations=u.generations+1
  where u.generations<allowance;
  return found;
end $$;

revoke all on function public.connect_reserve(uuid,text,text,integer,integer,integer,integer) from public,anon,authenticated;
grant execute on function public.connect_reserve(uuid,text,text,integer,integer,integer,integer) to service_role;
commit;
