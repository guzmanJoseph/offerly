# Development schema
This branch needs no new migration. Existing public.applications and public.contacts must each have user_id and id. Use a disposable development clone with synthetic records. The committed files alone cannot restore the base schema.

Inspect the schema locally before using the UI.

    select tablename, rowsecurity from pg_tables where schemaname='public';
    select tablename,cmd,qual,with_check from pg_policies where schemaname='public';

Check select, insert, update and delete with two test accounts, including attempts to change user_id. Verify storage.objects and resume_preferences independently. Client filters cannot enforce authorization.

Existing Gmail additions run after base tables, in order 202609190001_gmail_filtering.sql then 20261018000000_gmail_history_import.sql. Skip already applied files. Use only an isolated database snapshot and restore that snapshot to roll back. No SQL ran this session.
