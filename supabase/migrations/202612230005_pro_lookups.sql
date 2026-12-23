begin;
update public.offerly_plans set reveals=100 where name='pro';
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
   -- Paid subscriptions have a bounded allocation independent of the free trial pool.
   if pro then
     if least(search_cap,global_cap,user_cap)<1 then return null; end if;
     select reveals into search_cap from public.offerly_plans where name='pro';
     user_cap:=ceil(search_cap*1.25);
     global_cap:=user_cap;
   end if;
   select (public.connect_balance(owner_id)->>'remaining')::integer into allowance;
   select coalesce(sum(coalesce(actual,reserved)),0),
          coalesce(sum(coalesce(actual,reserved)) filter(where user_id=owner_id),0)
     into spent,owner_spent from public.connect_meter
     where period=month_key and kind in ('reveal','fullsearch')
       and coalesce(paid,false)=pro and (not pro or user_id=owner_id)
       and user_id not in (select user_id from public.connect_unlimited_accounts);
   if coalesce(allowance,0)<1 or spent>=global_cap or owner_spent>=user_cap
      or spent+cost>global_cap or owner_spent+cost>user_cap
      then return null; end if;
   if (select count(*) from public.connect_meter where user_id=owner_id and period=month_key and kind=operation and coalesce(paid,false)=pro)
      >=(case when operation in ('search','fullsearch') then search_cap else user_cap end) then return null; end if;
 end if;
 insert into public.connect_meter(paid,user_id,period,kind,request_key,reserved)
 values(pro or unlimited,owner_id,month_key,operation,dedup,cost)
 on conflict do nothing returning id into slot;
 return slot;
end $$;

commit;
