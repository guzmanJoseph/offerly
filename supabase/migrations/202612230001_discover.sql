begin;
create table public.discover_employers(domain text primary key,name text not null);
create table public.discover_sources(id text primary key,domain text references public.discover_employers,provider text,permission text,last_success timestamptz,next_run timestamptz);
create table public.discover_runs(id bigint generated always as identity primary key,source text,at timestamptz default now(),result text);
create table public.discover_jobs(
 id uuid primary key default gen_random_uuid(),domain text references public.discover_employers,
 url text not null, title_key text not null, details jsonb not null,
 discovered timestamptz default now(), verified timestamptz default now(),expired timestamptz,
 search tsvector generated always as (to_tsvector('simple',coalesce(details->>'company','')||' '||title_key||' '||coalesce(details->>'description',''))) stored);
create index discover_search on public.discover_jobs using gin(search);
create index discover_filters on public.discover_jobs using gin(details);
create index discover_page on public.discover_jobs(discovered desc,id) where expired is null;
create index discover_domain on public.discover_jobs(domain,url);
create table public.discover_records(source text references public.discover_sources,external_id text,job uuid references public.discover_jobs,active boolean,details jsonb,primary key(source,external_id));
create index discover_record_job on public.discover_records(job) where active;
create table public.discover_state(user_id uuid default auth.uid() references auth.users on delete cascade,kind text,key text,value jsonb not null,changed timestamptz default now(),primary key(user_id,kind,key));
create index discover_alerts on public.discover_state(kind,user_id);
alter table public.applications add column discover_id uuid references public.discover_jobs;
create unique index discover_application on public.applications(user_id,discover_id) where discover_id is not null;
do $$ declare t text; begin
 foreach t in array array['discover_jobs','discover_state','discover_records','discover_sources','discover_runs','discover_employers'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 end loop;
end $$;
grant select on public.discover_jobs to authenticated;
create policy active_jobs on public.discover_jobs for select to authenticated using(expired is null);
grant select,insert,update,delete on public.discover_state to authenticated;
create policy owned on public.discover_state for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
commit;
