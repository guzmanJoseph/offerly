begin;
-- Metadata from a public posting only. Never infer the employer from an ATS hostname.
alter table public.applications add column connect_posting jsonb
  check(connect_posting is null or (jsonb_typeof(connect_posting)='object' and octet_length(connect_posting::text)<=80000));
create table public.connect_preferences(
 user_id uuid primary key default auth.uid() references auth.users on delete cascade,
 discovery boolean not null default false, auto_reveal boolean not null default false,
 auto_draft boolean not null default false
);
create table public.connect_jobs(
 user_id uuid references auth.users on delete cascade, application_id text,
 state text not null default 'pending', queued_at timestamptz default now(),
 lease_until timestamptz, attempts integer not null default 0, context jsonb, notice text,
 primary key(user_id,application_id)
);
create index on public.connect_jobs(state,queued_at);
create table public.connect_people(
 user_id uuid, application_id text, person_key text, position integer not null check(position between 1 and 3),
 lookup_id uuid, lookup_meter uuid, person jsonb not null, drafts jsonb not null default '{}', contact_id text,
 created_at timestamptz default now(), updated_at timestamptz default now(),
 primary key(user_id,application_id,person_key),
 foreign key(user_id,application_id) references public.connect_jobs on delete cascade
);
create table public.connect_meter(
 id uuid default gen_random_uuid() primary key, user_id uuid not null references auth.users on delete cascade,
 period date not null, kind text not null check(kind in ('search','fullsearch','reveal','draft')),
 request_key text not null, reserved numeric not null, actual numeric, state text default 'reserved',
 created_at timestamptz default now(), unique(user_id,period,kind,request_key)
);
create table public.connect_history(
 id bigint generated always as identity primary key,user_id uuid,application_id text,person_key text,
 event text not null,occurred_at timestamptz default now(),
 foreign key(user_id,application_id,person_key) references public.connect_people on delete cascade
);
alter table public.connect_preferences enable row level security;
alter table public.connect_jobs enable row level security;
alter table public.connect_people enable row level security;
alter table public.connect_meter enable row level security;
alter table public.connect_history enable row level security;
revoke all on public.connect_preferences,public.connect_jobs,public.connect_people,public.connect_meter,public.connect_history from public,anon,authenticated;
grant all on public.connect_preferences,public.connect_jobs,public.connect_people,public.connect_meter,public.connect_history to service_role;
grant select,insert,update on public.connect_preferences to authenticated;
create policy own_connect_settings on public.connect_preferences for all to authenticated
 using(user_id=auth.uid()) with check(user_id=auth.uid());

create function public.connect_enqueue() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='DELETE' then
   delete from public.connect_jobs where user_id=old.user_id and application_id=old.id::text;
   return old;
 end if;
 if new.status::text='Applied' then
   insert into public.connect_jobs(user_id,application_id) values(new.user_id,new.id::text) on conflict do nothing;
 end if;
 return new;
end $$;
create trigger offerly_connect_enqueue after insert or update of status or delete on public.applications
 for each row execute function public.connect_enqueue();

create function public.connect_claim(owner_id uuid, job_id text)
returns setof public.connect_jobs language sql security definer set search_path='' as $$
 with next_job as (
   select j.user_id,j.application_id from public.connect_jobs j
   where (owner_id is null or (j.user_id=owner_id and j.application_id=job_id))
    and (j.state='pending' or (j.state='working' and j.lease_until<now())) and j.attempts<3
   order by queued_at limit 1 for update skip locked
 )
 update public.connect_jobs j set state='working',lease_until=now()+interval '3 minutes',attempts=attempts+1
 from next_job n where j.user_id=n.user_id and j.application_id=n.application_id returning j.*;
$$;

-- Single serial reservation across all workers. Unknown outcomes keep the full reservation.
create function public.connect_reserve(owner_id uuid, operation text, dedup text, search_cap integer,
 global_cap integer, user_cap integer, draft_cap integer)
returns uuid language plpgsql security definer set search_path='' as $$
declare
 month_key date:=date_trunc('month',now() at time zone 'UTC')::date;
 pro boolean; allowance integer; slot uuid;
 spent numeric; owner_spent numeric;
 cost numeric:=case when operation='fullsearch' then 0.25 when operation='reveal' then 1 else 0 end;
begin
 perform pg_advisory_xact_lock(828452010);
 select exists(select 1 from public.offerly_entitlements where user_id=owner_id and pro_until>now()) into pro;
 if operation='draft' then
   select generations into allowance from public.offerly_plans where name=case when pro then 'pro' else 'free' end;
   if coalesce(allowance,0)<1 or (select count(*) from public.connect_meter where period=month_key and kind='draft')>=draft_cap then return null; end if;
   insert into public.offerly_usage as u(user_id,period,generations) values(owner_id,month_key,1)
   on conflict(user_id,period) do update set generations=u.generations+1 where u.generations<allowance;
   if not found then return null; end if;
 else
   if exists(select 1 from public.connect_meter where state='blocked') then return null; end if;
   select reveals into allowance from public.offerly_plans where name=case when pro then 'pro' else 'free' end;
   select coalesce(sum(coalesce(actual,reserved)),0),
          coalesce(sum(coalesce(actual,reserved)) filter(where user_id=owner_id),0)
     into spent,owner_spent from public.connect_meter
     where period=month_key and kind in ('reveal','fullsearch');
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

-- Transactional save with a per-owner lock across postings.
create function public.connect_save(owner_id uuid,job_id text,person_id text)
returns text language plpgsql security definer set search_path='' as $$
declare p jsonb; cid text;
begin
 perform pg_advisory_xact_lock(hashtextextended(owner_id::text,1));
 select person,contact_id into p,cid from public.connect_people
 where user_id=owner_id and application_id=job_id and person_key=person_id for update;
 if p is null then raise exception 'No match'; end if;
 select c.id::text into cid from public.contacts c where c.user_id=owner_id and
   (c.id::text=cid or (nullif(p->>'email','') is not null and lower(c.email)=lower(p->>'email'))
   or (nullif(p->>'linkedin','') is not null and c.linkedin_url=p->>'linkedin')
   or exists(select 1 from public.connect_people q where q.user_id=owner_id and q.person_key=person_id and q.contact_id=c.id::text))
   limit 1;
 if cid is null then
   if p->>'source'='Networking' or p->>'masked'='true' then raise exception 'Confirm identity first'; end if;
   insert into public.contacts(user_id,name,company,role,email,linkedin_url,relationship_type,status,notes)
   values(owner_id,p->>'name',p->>'company',p->>'role',p->>'email',p->>'linkedin','Recruiter','Want to Reach Out','Offerly Connect · '||(p->>'source'))
   returning id::text into cid;
 end if;
 update public.connect_people set contact_id=cid where user_id=owner_id and application_id=job_id and person_key=person_id;
 insert into public.offerly_outreach(user_id,application_id,contact_id) values(owner_id,job_id,cid) on conflict do nothing;
 return cid;
end $$;
revoke all on function public.connect_enqueue(),public.connect_claim(uuid,text),public.connect_reserve(uuid,text,text,integer,integer,integer,integer),public.connect_save(uuid,text,text) from public,anon,authenticated;
grant execute on function public.connect_claim(uuid,text),public.connect_reserve(uuid,text,text,integer,integer,integer,integer),public.connect_save(uuid,text,text) to service_role;
create function public.connect_log(owner_id uuid,job_id text,person_id text,action_name text,reminder date)
returns void language plpgsql security definer set search_path='' as $$
declare cid text; rec public.offerly_outreach; stamp timestamptz:=now();
begin
 select contact_id into cid from public.connect_people
 where user_id=owner_id and application_id=job_id and person_key=person_id;
 if cid is null or not exists(select 1 from public.contacts where user_id=owner_id and id::text=cid and status::text is distinct from 'Archived')
   or not exists(select 1 from public.applications where user_id=owner_id and id::text=job_id and status::text in ('Applied','Assessment','Interview','Offer'))
 then raise exception 'Unavailable'; end if;
 insert into public.offerly_outreach(user_id,application_id,contact_id) values(owner_id,job_id,cid) on conflict do nothing;
 select * into strict rec from public.offerly_outreach where user_id=owner_id and application_id=job_id and contact_id=cid for update;
 if rec.stopped then raise exception 'Stopped'; end if;
 if action_name='contacted' and rec.contacted_at is null then
   if reminder is null then raise exception 'Reminder required'; end if;
   rec.contacted_at:=stamp;
   rec.remind_on:=reminder;
   update public.contacts set last_contacted=current_date,
     status=case when status::text='Want to Reach Out' then 'Reached Out' else status end
     where user_id=owner_id and id::text=cid;
 elsif rec.contacted_at is null then raise exception 'Confirm contact first';
 elsif action_name='reply' and rec.replied_at is null then rec.replied_at:=stamp; rec.remind_on:=null;
 elsif action_name='interview' and rec.interviewed_at is null then rec.interviewed_at:=stamp;
 elsif action_name='reminder' and rec.replied_at is null then rec.remind_on:=reminder;
 else raise exception 'Already recorded'; end if;
 update public.offerly_outreach set contacted_at=rec.contacted_at,replied_at=rec.replied_at,
   interviewed_at=rec.interviewed_at,remind_on=rec.remind_on
 where user_id=owner_id and application_id=job_id and contact_id=cid;
 insert into public.connect_history(user_id,application_id,person_key,event) values(owner_id,job_id,person_id,action_name);
end $$;
revoke all on function public.connect_log(uuid,text,text,text,date) from public,anon,authenticated;
grant execute on function public.connect_log(uuid,text,text,text,date) to service_role;
grant select on public.offerly_outreach to service_role;

create function public.connect_contact_deleted() returns trigger language plpgsql security definer set search_path='' as $$
begin
 delete from public.connect_people where user_id=old.user_id and (contact_id=old.id::text or person_key='contact:'||old.id::text);
 return old;
end $$;
revoke all on function public.connect_contact_deleted() from public,anon,authenticated;
create trigger connect_contact_deleted after delete on public.contacts for each row execute function public.connect_contact_deleted();
-- Aggregate before PostgREST pagination. A response belongs to an outreach thread.
create function public.connect_stats(owner_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 with threads as (
   select * from public.offerly_outreach where user_id=owner_id and contacted_at is not null
 ), usage_totals as (
   select coalesce(sum(actual),0) credits,
          coalesce(sum(reserved) filter(where actual is null),0) unresolved
   from public.connect_meter where user_id=owner_id and kind in ('reveal','fullsearch')
     and period=date_trunc('month',now() at time zone 'UTC')::date
 ), found as (
   select count(distinct person_key) discovered,
     count(distinct person_key) filter(where person->>'source' in ('Apollo','FullEnrich') and nullif(person->>'email','') is not null) revealed
   from public.connect_people where user_id=owner_id
 ), metrics as (
   select count(distinct contact_id) contacted,count(*) filter(where replied_at>=contacted_at) responses,
     count(*) filter(where interviewed_at>=contacted_at) interviews,
     coalesce(round(100.0*count(*) filter(where replied_at>=contacted_at)/nullif(count(*),0)),0) as "responseRate"
   from threads
 ), upcoming as (
   select t.application_id,t.contact_id,t.remind_on,c.name,a.company,a.role from threads t
    join public.contacts c on c.user_id=owner_id and c.id::text=t.contact_id
    join public.applications a on a.user_id=owner_id and a.id::text=t.application_id
    where not t.stopped and t.remind_on is not null and t.replied_at is null
    order by t.remind_on limit 30
 )
 select to_jsonb(f)||to_jsonb(m)||to_jsonb(u)||jsonb_build_object('reminders',
   coalesce((select jsonb_agg(to_jsonb(r) order by r.remind_on) from upcoming r),'[]'::jsonb))
 from found f, metrics m, usage_totals u;
$$;
revoke all on function public.connect_stats(uuid) from public,anon,authenticated;
grant execute on function public.connect_stats(uuid) to service_role;
commit;
