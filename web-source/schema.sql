-- Separate application schema. Existing office_state and office_states are not modified.
create schema aop_free_private;
revoke all on schema aop_free_private from public;
grant usage on schema aop_free_private to authenticated;

create table public.aop_free_profiles (
 user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
 email text not null default (auth.jwt()->>'email') check (length(email) between 3 and 320),
 display_name text not null check (length(trim(display_name)) between 1 and 150),
 office_name text not null default '' check (length(office_name)<=200),
 phone text not null default '' check(length(phone)<=40),
 address text not null default '' check(length(address)<=1000),
 created_at timestamptz not null default now()
);
create table public.aop_free_records (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 kind text not null check(kind in ('clients','cases','invoices','receipts','wallet','diary')),
 payload jsonb not null check(jsonb_typeof(payload)='object' and octet_length(payload::text)<=100000),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index aop_free_records_user_kind on public.aop_free_records(user_id,kind,created_at desc);
create table public.aop_free_suspensions (
 user_id uuid primary key references public.aop_free_profiles(user_id) on delete cascade,
 created_at timestamptz not null default now()
);
create table aop_free_private.admins (
 user_id uuid primary key references auth.users(id) on delete cascade
);
revoke all on aop_free_private.admins from public, anon, authenticated;

create function aop_free_private.verified() returns boolean
 language sql stable security definer set search_path='' as $$
 select exists(select 1 from auth.users u where u.id=(select auth.uid()) and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false));
 $$;
create function aop_free_private.is_admin() returns boolean
 language sql stable security definer set search_path='' as $$
 select aop_free_private.verified() and exists(select 1 from aop_free_private.admins a where a.user_id=(select auth.uid()));
 $$;
create function aop_free_private.can_use_office() returns boolean
 language sql stable security definer set search_path='' as $$
 select aop_free_private.verified() and not exists(select 1 from public.aop_free_suspensions s where s.user_id=(select auth.uid()));
 $$;
revoke all on function aop_free_private.verified(),aop_free_private.is_admin(),aop_free_private.can_use_office() from public, anon;
grant execute on function aop_free_private.verified(),aop_free_private.is_admin(),aop_free_private.can_use_office() to authenticated;

-- Security-invoker RPC returns a boolean, never admin identifiers.
create function public.aop_free_is_admin() returns boolean
 language sql stable security invoker set search_path='' as $$select aop_free_private.is_admin();$$;
revoke all on function public.aop_free_is_admin() from public, anon;
grant execute on function public.aop_free_is_admin() to authenticated;

alter table public.aop_free_profiles enable row level security;
alter table public.aop_free_records enable row level security;
alter table public.aop_free_suspensions enable row level security;
alter table aop_free_private.admins enable row level security;
revoke all on public.aop_free_profiles,public.aop_free_records,public.aop_free_suspensions from public, anon, authenticated;
grant select on public.aop_free_profiles to authenticated;
grant insert(display_name,office_name,phone,address) on public.aop_free_profiles to authenticated;
grant update(display_name,office_name,phone,address) on public.aop_free_profiles to authenticated;
grant select,delete on public.aop_free_records to authenticated;
grant insert(kind,payload) on public.aop_free_records to authenticated;
grant update(payload) on public.aop_free_records to authenticated;
grant select,delete on public.aop_free_suspensions to authenticated;
grant insert(user_id) on public.aop_free_suspensions to authenticated;

create policy aop_profiles_read on public.aop_free_profiles for select to authenticated
 using ((select aop_free_private.verified()) and (user_id=(select auth.uid()) or (select aop_free_private.is_admin())));
create policy aop_profiles_insert on public.aop_free_profiles for insert to authenticated
 with check (user_id=(select auth.uid()) and (select aop_free_private.can_use_office()) and email=(auth.jwt()->>'email'));
create policy aop_profiles_update on public.aop_free_profiles for update to authenticated
 using (user_id=(select auth.uid()) and (select aop_free_private.can_use_office()))
 with check (user_id=(select auth.uid()) and (select aop_free_private.can_use_office()));
create policy aop_records_read on public.aop_free_records for select to authenticated
 using (user_id=(select auth.uid()) and (select aop_free_private.can_use_office()));
create policy aop_records_insert on public.aop_free_records for insert to authenticated
 with check (user_id=(select auth.uid()) and (select aop_free_private.can_use_office()));
create policy aop_records_update on public.aop_free_records for update to authenticated
 using (user_id=(select auth.uid()) and (select aop_free_private.can_use_office()))
 with check (user_id=(select auth.uid()) and (select aop_free_private.can_use_office()));
create policy aop_records_delete on public.aop_free_records for delete to authenticated
 using (user_id=(select auth.uid()) and (select aop_free_private.can_use_office()));
create policy aop_suspensions_read on public.aop_free_suspensions for select to authenticated
 using ((select aop_free_private.verified()) and (user_id=(select auth.uid()) or (select aop_free_private.is_admin())));
create policy aop_suspensions_insert on public.aop_free_suspensions for insert to authenticated
 with check ((select aop_free_private.is_admin()) and user_id<>(select auth.uid()));
create policy aop_suspensions_delete on public.aop_free_suspensions for delete to authenticated
 using ((select aop_free_private.is_admin()) and user_id<>(select auth.uid()));

create function aop_free_private.touch_record() returns trigger
 language plpgsql security invoker set search_path='' as $$
 begin new.updated_at=clock_timestamp(); return new; end;
 $$;
revoke all on function aop_free_private.touch_record() from public, anon, authenticated;
create trigger aop_touch_record before update on public.aop_free_records for each row execute function aop_free_private.touch_record();
