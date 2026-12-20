-- Restricted username registry. Supabase Auth stores and verifies all passwords.
create table public.aop_username_accounts (
 username text primary key check (username ~ '^[a-z0-9][a-z0-9_.-]{2,31}$'),
 user_id uuid not null unique references auth.users(id) on delete cascade,
 recovery_hash text not null check (recovery_hash ~ '^[a-f0-9]{64}$'),
 active boolean not null default false,
 created_at timestamptz not null default now()
);
alter table public.aop_username_accounts enable row level security;
revoke all on public.aop_username_accounts from public,anon,authenticated;
grant select,insert,update,delete on public.aop_username_accounts to service_role;
create table public.aop_password_attempts (
 id bigint generated always as identity primary key,
 action text not null check(action in ('signup','login','recover','convert','legacy')),
 ip_hash text not null, name_hash text not null,
 created_at timestamptz not null default now()
);
alter table public.aop_password_attempts enable row level security;
revoke all on public.aop_password_attempts from public,anon,authenticated;
grant select,insert,delete on public.aop_password_attempts to service_role;
grant usage,select on sequence public.aop_password_attempts_id_seq to service_role;
create index aop_password_attempts_ip on public.aop_password_attempts(action,ip_hash,created_at);
create index aop_password_attempts_name on public.aop_password_attempts(action,name_hash,created_at);
create index aop_password_attempts_time on public.aop_password_attempts(created_at);
create function public.aop_password_gate(p_action text,p_ip_hash text,p_name_hash text)
returns boolean language plpgsql set search_path='' as $$
begin
 if p_action not in ('signup','login','recover','convert','legacy') then return false; end if;
 perform pg_catalog.pg_advisory_xact_lock(945313984);
 delete from public.aop_password_attempts where created_at < now()-interval '25 hours';
 if p_action='signup' then
  if (select count(*) from public.aop_password_attempts where action='signup' and created_at>now()-interval '24 hours')>=200 then return false; end if;
  if (select count(*) from public.aop_password_attempts where action='signup' and ip_hash=p_ip_hash and created_at>now()-interval '1 hour')>=5 then return false; end if;
 elsif p_action='recover' then
  if (select count(*) from public.aop_password_attempts where action='recover' and name_hash=p_name_hash and created_at>now()-interval '30 minutes')>=5 then return false; end if;
  if (select count(*) from public.aop_password_attempts where action='recover' and ip_hash=p_ip_hash and created_at>now()-interval '30 minutes')>=15 then return false; end if;
 else
  if (select count(*) from public.aop_password_attempts where action=p_action and name_hash=p_name_hash and created_at>now()-interval '15 minutes')>=10 then return false; end if;
  if (select count(*) from public.aop_password_attempts where action=p_action and ip_hash=p_ip_hash and created_at>now()-interval '15 minutes')>=30 then return false; end if;
 end if;
 insert into public.aop_password_attempts(action,ip_hash,name_hash) values(p_action,p_ip_hash,p_name_hash);
 return true;
end $$;
revoke all on function public.aop_password_gate(text,text,text) from public,anon,authenticated;
grant execute on function public.aop_password_gate(text,text,text) to service_role;
