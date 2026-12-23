begin;
alter table public.inbox_messages add column auto_applied boolean not null default false;

create function public.inbox_words(value text) returns text
language sql immutable strict set search_path='' as $$
 select trim(regexp_replace(lower(normalize(value,NFKC)), '[^[:alnum:]+#]+',' ','g'))
$$;

-- AFTER INSERT runs only for a new fingerprint. Both writes commit together.
create function public.inbox_advance() returns trigger
language plpgsql security definer set search_path='' as $$
declare
 target public.applications%rowtype;
 stage text := new.suggestion;
 content text;
begin
 if stage not in ('Applied','Assessment','Interview','Offer','Rejected')
    or new.subject ~* 'forwarding confirmation|confirmation of forwarding'
    or new.preview ~* '^Confirmation code' then return new; end if;
 content := ' ' || public.inbox_words(new.subject) || ' | ' ||
   public.inbox_words((regexp_split_to_array(new.preview,E'\n(On .+wrote:|From:|>|-+Original Message)','i'))[1]) || ' ';
 if content ~ ' (not able to|unable to|cannot|do not|will not invite|cancelled|canceled|withdrawn|rescinded) '
 then return new; end if;
 begin
   select a.* into strict target from public.applications a
   cross join lateral (select regexp_replace(public.inbox_words(a.company),
     '( (inc|llc|ltd|corporation|corp|limited))+$','') as employer,
     public.inbox_words(a.role) as title) m
   where a.user_id=new.user_id and length(employer)>=2 and length(title)>=2 and employer<>title
     and strpos(content,' '||employer||' ')>0 and strpos(content,' '||title||' ')>0
   limit 2 for update of a;
 exception when no_data_found or too_many_rows then return new;
 end;
 if target.status='Saved'
    or (target.status='Applied' and stage in ('Assessment','Interview','Offer','Rejected'))
    or (target.status='Assessment' and stage in ('Interview','Offer','Rejected'))
    or (target.status='Interview' and stage in ('Offer','Rejected')) then
   update public.applications set status=stage,updated_at=now(),
     date_applied=coalesce(date_applied,current_date)
     where id=target.id and user_id=new.user_id and status=target.status;
   if found then
     update public.inbox_messages set auto_applied=true,
       subject=target.company||' · '||target.role, preview=target.status||' → '||stage
       where id=new.id and user_id=new.user_id;
   end if;
 end if;
 return new;
end $$;
revoke all on function public.inbox_advance() from public,anon,authenticated;
create trigger advance_application after insert on public.inbox_messages
for each row execute function public.inbox_advance();
commit;
