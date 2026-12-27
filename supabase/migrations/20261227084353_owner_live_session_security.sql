create or replace function public.aop_owner_session_security(p_user uuid, p_session uuid, p_aal text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'active', exists(select 1 from public.aop_admin_owners o join auth.sessions s on s.user_id=o.user_id where o.user_id=p_user and s.id=p_session and (s.not_after is null or s.not_after>now())),
    'mfaEnrolled', exists(select 1 from public.aop_admin_owners o join auth.mfa_factors f on f.user_id=o.user_id where o.user_id=p_user and f.status='verified'),
    'mfaRequired', exists(select 1 from public.aop_admin_owners o join auth.mfa_factors f on f.user_id=o.user_id where o.user_id=p_user and f.status='verified') and not coalesce(p_aal='aal2' and exists(select 1 from auth.sessions s where s.user_id=p_user and s.id=p_session and s.aal='aal2' and (s.not_after is null or s.not_after>now())),false),
    'sessionCount', (select count(*) from public.aop_admin_owners o join auth.sessions s on s.user_id=o.user_id where o.user_id=p_user and (s.not_after is null or s.not_after>now()))
  );
$$;
revoke all on function public.aop_owner_session_security(uuid,uuid,text) from public, anon, authenticated;
grant execute on function public.aop_owner_session_security(uuid,uuid,text) to service_role;
comment on function public.aop_owner_session_security(uuid,uuid,text) is 'Service-role only: owner membership, active Auth session and enrolled MFA assurance. No user records returned.';