-- Only manually approved text, never practice_state or document URLs.
create table public.case_brief_shares (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 recipient_id uuid not null references auth.users(id) on delete cascade,
 brief text not null check (char_length(btrim(brief)) between 1 and 2000),
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default (now()+interval '7 days'),
 check (recipient_id<>owner_id)
);
create index case_brief_recipient on public.case_brief_shares(recipient_id,expires_at);
create index case_brief_owner on public.case_brief_shares(owner_id,created_at);
alter table public.case_brief_shares enable row level security;
revoke all on public.case_brief_shares from public, anon, authenticated;
grant select,delete on public.case_brief_shares to authenticated;
grant insert(recipient_id,brief) on public.case_brief_shares to authenticated;
create policy brief_session on public.case_brief_shares as restrictive for all to authenticated
 using (exists(select 1 from public.practice_state where user_id=(select auth.uid())))
 with check (exists(select 1 from public.practice_state where user_id=(select auth.uid())));
create policy brief_read on public.case_brief_shares for select to authenticated
 using (owner_id=(select auth.uid()) or (recipient_id=(select auth.uid()) and expires_at>now()));
create policy brief_create on public.case_brief_shares for insert to authenticated
 with check (owner_id=(select auth.uid()) and (select aop_billing_internal.can_write_current()));
create policy brief_revoke on public.case_brief_shares for delete to authenticated
 using (owner_id=(select auth.uid()));
