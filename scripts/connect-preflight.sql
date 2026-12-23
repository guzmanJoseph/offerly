-- Only inspect schema metadata. No application or user rows.
with required(table_name, fields) as (values
 ('applications','id user_id company role status'),
 ('contacts','id user_id name company role email linkedin_url relationship_type status notes last_contacted'),
 ('autofill_profiles','user_id profile_data')
), checks as (
 select r.table_name,f.field,c.udt_name
 from required r cross join lateral unnest(string_to_array(r.fields,' ')) f(field)
 left join information_schema.columns c on c.table_schema='public'
 and c.table_name=r.table_name and c.column_name=f.field
)
select t.table_name,t.rowsecurity as rls,
 string_agg(t.field||'='||coalesce(t.udt_name,'MISSING'),', ' order by t.field) as columns
from (select checks.*,p.rowsecurity from checks left join pg_tables p
 on p.schemaname='public' and p.tablename=checks.table_name) t
group by t.table_name,t.rowsecurity
union all
select 'existing objects',null,coalesce(string_agg(tablename,', '),'none')
from pg_tables where schemaname='public' and tablename ~ '^(connect_|offerly_(outreach|plans|usage|entitlements|stage_events)$)'
union all
select 'contacts extra required fields',null,coalesce(string_agg(column_name,', '),'none')
from information_schema.columns where table_schema='public' and table_name='contacts'
and is_nullable='NO' and column_default is null and is_identity='NO' and is_generated='NEVER'
and column_name not in ('user_id','name','company','role','email','linkedin_url','relationship_type','status','notes')
union all
select 'applications.connect_posting',null,case when exists(select 1 from information_schema.columns where table_schema='public' and table_name='applications' and column_name='connect_posting') then 'already exists' else 'absent' end;
