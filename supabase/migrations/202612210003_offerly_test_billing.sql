begin;
create table public.offerly_test_customers (
  user_id uuid primary key references auth.users on delete cascade,
  customer text unique not null, revision bigint not null default 0
);
create table public.offerly_test_receipts (
  event_id text primary key, customer text references public.offerly_test_customers(customer) on delete cascade,
  recorded_at timestamptz not null default now()
);
alter table public.offerly_test_customers enable row level security;
alter table public.offerly_test_receipts enable row level security;
revoke all on public.offerly_test_customers,public.offerly_test_receipts from public,anon,authenticated;
grant select,insert on public.offerly_test_customers to service_role;
grant select on public.offerly_test_receipts to service_role;

-- Reject a stale snapshot if another handler committed during the Stripe read.
create function public.offerly_apply_test_event(p_customer text,p_revision bigint,p_event text,p_expiry timestamptz)
returns boolean language plpgsql security definer set search_path='' as $$
declare
  c public.offerly_test_customers;
begin
  select * into c from public.offerly_test_customers where customer=p_customer for update;
  if not found then return false; end if;
  if exists(select 1 from public.offerly_test_receipts where event_id=p_event) then return true; end if;
  if c.revision<>p_revision then return false; end if;
  insert into public.offerly_test_receipts(event_id,customer) values(p_event,p_customer);
  update public.offerly_test_customers set revision=revision+1 where customer=p_customer;
  insert into public.offerly_entitlements(user_id,pro_until) values(c.user_id,p_expiry)
    on conflict(user_id) do update set pro_until=excluded.pro_until;
  return true;
end $$;
revoke all on function public.offerly_apply_test_event(text,bigint,text,timestamptz) from public,anon,authenticated;
grant execute on function public.offerly_apply_test_event(text,bigint,text,timestamptz) to service_role;
commit;
