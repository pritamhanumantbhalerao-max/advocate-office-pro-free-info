-- Retire the P3 client portal without deleting historical data or changing office records.
revoke all privileges on table public.case_brief_shares from public, anon, authenticated;
revoke insert(recipient_id,brief) on public.case_brief_shares from public,anon,authenticated;
create policy brief_portal_retired on public.case_brief_shares as restrictive for all to public using(false) with check(false);
