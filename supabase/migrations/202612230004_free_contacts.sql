begin;
update public.offerly_plans set reveals=10 where name='free';
create or replace function public.connect_balance(owner_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 with account as (
 select exists(select 1 from public.offerly_entitlements where user_id=owner_id and pro_until>now()) as pro,
 exists(select 1 from public.connect_unlimited_accounts where user_id=owner_id) as unlimited
 )
 select jsonb_build_object('pro',pro,'unlimited',unlimited,'remaining',
 greatest(0,reveals-(select count(distinct case when pro then id::text else request_key end) from public.connect_meter where user_id=owner_id
 and kind='reveal' and paid=pro and (pro or state in ('reserved','delivered')) and (not pro or period=date_trunc('month',now() at time zone 'UTC')::date))))
 from account join public.offerly_plans on name=case when pro then 'pro' else 'free' end;
$$;
revoke all on function public.connect_balance(uuid) from public,anon,authenticated;
grant execute on function public.connect_balance(uuid) to service_role;
commit;
