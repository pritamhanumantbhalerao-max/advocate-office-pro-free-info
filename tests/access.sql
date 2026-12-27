\set ON_ERROR_STOP on
begin;
create role authenticated;
create role anon;
create schema auth;
create schema storage;
create schema aop_billing_internal;
create function auth.uid() returns uuid language sql stable as $$select current_setting('test.uid')::uuid$$;
create function aop_billing_internal.can_write_current() returns boolean language sql stable as $$select true$$;
create function storage.allow_only_operation(text) returns boolean language sql stable as $$select current_setting('test.operation')=$1$$;
create table auth.users(id uuid primary key);
create table public.practice_state(user_id uuid);
create table storage.objects(id uuid primary key,name text,bucket_id text,owner_id text);
alter table storage.objects enable row level security;
create policy own on storage.objects for select to authenticated using (owner_id=auth.uid()::text);
grant usage on schema storage,auth,aop_billing_internal to authenticated;
grant select on storage.objects,public.practice_state to authenticated;
insert into auth.users select ('00000000-0000-4000-8000-00000000000'||n)::uuid from generate_series(1,3) n;
insert into public.practice_state select id from auth.users;
insert into storage.objects select id,id||'/MHTE000000000001/file.pdf','case-documents',id from auth.users;
\i supabase/migrations/20261227115057_p3_private_client_briefs.sql
\i tests/portal.sql
set local role authenticated;
set local test.uid='00000000-0000-4000-8000-000000000001';
set local test.operation='storage.object.get_authenticated';
insert into public.case_brief_shares(recipient_id,brief,document_id,document_path)
 select '00000000-0000-4000-8000-000000000002','test',id,name from storage.objects;
set local test.uid='00000000-0000-4000-8000-000000000002';
do $$begin
 assert (select count(*) from storage.objects)=2;
 delete from public.case_brief_shares;assert not found;
end$$;
set local test.operation='storage.object.sign';
do $$begin assert (select count(*) from storage.objects)=1; end$$;
set local test.operation='storage.object.get_authenticated';
set local test.uid='00000000-0000-4000-8000-000000000003';
do $$begin assert (select count(*) from storage.objects)=1;assert (select count(*) from public.case_brief_shares)=0;end$$;
reset role;
update public.case_brief_shares set expires_at=now()-interval '1 second';
set local role authenticated;
set local test.uid='00000000-0000-4000-8000-000000000002';
do $$begin assert (select count(*) from storage.objects)=1;end$$;
set local test.uid='00000000-0000-4000-8000-000000000001';
do $$begin delete from public.case_brief_shares;assert found;end$$;
rollback;
\echo PASS document access controls
