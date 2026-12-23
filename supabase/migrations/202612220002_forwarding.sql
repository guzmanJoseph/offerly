begin;
create table public.inbox_aliases (
 user_id uuid primary key default auth.uid() references auth.users on delete cascade,
 token uuid unique not null default gen_random_uuid()
);
create table public.inbox_messages (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users on delete cascade,
 fingerprint text not null,
 subject text not null,
 preview text not null,
 suggestion text not null,
 received_at timestamptz not null default now(),
 unique(user_id,fingerprint)
);
create index on public.inbox_messages(user_id,received_at desc);
alter table public.inbox_aliases enable row level security;
alter table public.inbox_messages enable row level security;
revoke all on public.inbox_aliases,public.inbox_messages from public,anon,authenticated;
grant select,delete on public.inbox_aliases,public.inbox_messages to authenticated;
grant insert(user_id) on public.inbox_aliases to authenticated;
grant select on public.inbox_aliases to service_role;
grant select,insert on public.inbox_messages to service_role;
create policy own_alias on public.inbox_aliases for all to authenticated
 using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy own_mail on public.inbox_messages for all to authenticated
 using(user_id=auth.uid()) with check(user_id=auth.uid());

create function public.inbox_apply(message uuid, job uuid, previous text, next_status text)
returns void language plpgsql security invoker set search_path='' as $$
begin
 if next_status not in ('Applied','Assessment','Interview','Offer','Rejected') or next_status is null
 then raise exception 'Choose an application status'; end if;
 delete from public.inbox_messages where id=message and user_id=auth.uid();
 if not found then raise exception 'Refresh inbox'; end if;
 update public.applications set status=next_status,updated_at=now()
 where id=job and user_id=auth.uid() and status=previous;
 if not found then raise exception 'Refresh applications'; end if;
end $$;
revoke all on function public.inbox_apply(uuid,uuid,text,text) from public,anon;
grant execute on function public.inbox_apply(uuid,uuid,text,text) to authenticated;
commit;
