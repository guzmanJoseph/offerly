-- Disposable empty local PostgreSQL database only. Run with psql -X -f.
\set ON_ERROR_STOP on
do $$ begin
 if current_database()<>'offerly_connect_test' or to_regclass('public.applications') is not null
 then raise exception 'Use an empty offerly_connect_test database'; end if;
end $$;
create role anon;
create role authenticated;
create role service_role bypassrls;
create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create table public.applications(id text primary key,user_id uuid,status text,company text,role text);
create table public.contacts(id uuid primary key default gen_random_uuid(),user_id uuid,name text,company text,
 role text,email text,linkedin_url text,relationship_type text,status text,notes text,last_contacted date);
\ir ../supabase/migrations/202612210001_offerly_journey.sql
\ir ../supabase/migrations/202612210002_offerly_outreach.sql
\ir ../supabase/migrations/202612210005_offerly_connect.sql
\ir ../supabase/migrations/202612220001_connect_account_limits.sql
begin;
do $$
declare
 a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); cid text; stats jsonb;
begin
 insert into auth.users values(a),(b);
 insert into public.applications values('job',a,'Saved','Example','Engineer');
 assert not exists(select from public.connect_jobs);
 update public.applications set status='Applied' where id='job';
 assert not exists(select from public.connect_claim(b,'job'));
 assert exists(select from public.connect_claim(a,'job'));
 assert not exists(select from public.connect_claim(a,'job'));
 assert public.connect_reserve(a,'reveal','one',5,2,1,5) is not null;
 assert public.connect_reserve(a,'reveal','one',5,2,3,5) is null;
 assert public.connect_reserve(a,'reveal','two',5,2,1,5) is null;
 assert public.connect_reserve(b,'reveal','one',5,2,1,5) is not null;
 assert public.connect_reserve(b,'search','job',5,2,3,5) is null;
 assert public.connect_reserve(a,'fullsearch','test',5,3,3,5) is not null;
 assert public.connect_reserve(a,'reveal','fractional',5,3,3,5) is null;
 assert (public.connect_stats(a)->>'unresolved')::numeric=1.25;
 insert into public.connect_unlimited_accounts(user_id) values(a);
 assert not has_table_privilege('authenticated','public.connect_unlimited_accounts','SELECT');
 assert not has_table_privilege('authenticated','public.connect_unlimited_accounts','INSERT');
 assert public.connect_reserve(a,'reveal','unlimited-one',0,0,0,0) is not null;
 assert public.connect_reserve(a,'reveal','unlimited-two',0,0,0,0) is not null;
 assert public.connect_reserve(a,'reveal','unlimited-two',0,0,0,0) is null;
 assert public.connect_reserve(a,'draft','unlimited-draft',0,0,0,0) is not null;
 assert public.connect_reserve(b,'reveal','limited',0,0,0,0) is null;
 -- The exempt user's spending does not consume the shared budget.
 assert public.connect_reserve(b,'fullsearch','still-available',5,2,3,5) is not null;
 assert public.connect_reserve(b,'draft','other-first',5,2,3,1) is not null;
 assert public.connect_reserve(b,'draft','other-second',5,2,3,1) is null;
 perform set_config('request.jwt.claim.sub',a::text,true);
 for i in 1..8 loop
   assert public.offerly_reserve_generation(false);
 end loop;
 assert not public.offerly_reserve_generation(true);
 perform set_config('request.jwt.claim.sub',b::text,true);
 for i in 1..4 loop
   assert public.offerly_reserve_generation(false);
 end loop;
 assert not public.offerly_reserve_generation(false);
 assert not has_function_privilege('authenticated','public.connect_claim(uuid,text)','EXECUTE');
 assert not has_table_privilege('authenticated','public.connect_people','SELECT');
 insert into public.connect_people(user_id,application_id,person_key,position,person)
 values(a,'job','apollo:one',1,'{"source":"Apollo","name":"Test","role":"Recruiter","company":"Example","email":"test@example.org"}');
 cid:=public.connect_save(a,'job','apollo:one');
 assert cid=public.connect_save(a,'job','apollo:one');
 assert (select count(*) from public.contacts)=1;
 perform public.connect_log(a,'job','apollo:one','contacted',current_date+7);
 assert jsonb_array_length(public.connect_stats(a)->'reminders')=1;
 perform public.connect_log(a,'job','apollo:one','reply',null);
 perform public.connect_log(a,'job','apollo:one','interview',null);
 stats:=public.connect_stats(a);
 assert stats->>'responseRate'='100' and stats->>'interviews'='1';
 assert jsonb_array_length(stats->'reminders')=0;
 assert public.connect_stats(b)->>'contacted'='0';
 delete from public.applications where id='job';
 assert not exists(select from public.connect_people);
end $$;
rollback;
