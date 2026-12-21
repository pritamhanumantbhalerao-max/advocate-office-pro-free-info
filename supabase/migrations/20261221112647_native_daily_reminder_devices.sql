create table public.aop_native_reminder_devices (
 token_hash text primary key check (token_hash ~ '^[0-9a-f]{64}$'),
 user_id uuid not null references auth.users(id) on delete cascade,
 session_id uuid not null references auth.sessions(id) on delete cascade,
 expires_at timestamptz not null,
 created_at timestamptz not null default now(),
 renewed_at timestamptz not null default now()
);
create index aop_native_reminder_devices_user_idx on public.aop_native_reminder_devices(user_id);
create index aop_native_reminder_devices_session_idx on public.aop_native_reminder_devices(session_id);
alter table public.aop_native_reminder_devices enable row level security;
revoke all on public.aop_native_reminder_devices from public, anon, authenticated;
grant select,insert,update,delete on public.aop_native_reminder_devices to service_role;
