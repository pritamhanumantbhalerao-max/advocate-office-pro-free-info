create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;
create table public.aop_court_sync_config (
 id boolean primary key default true check(id),
 enabled boolean not null default false,
 free_budget_paise integer not null default 0 check(free_budget_paise between 0 and 20000),
 trial_expires_at timestamptz,
 daily_limit integer not null default 5 check(daily_limit between 1 and 10)
);
insert into public.aop_court_sync_config(id) values(true);
create table public.aop_court_sync_days (
 run_day date primary key, started_at timestamptz not null default now(), reserved_count integer not null default 0
);
create table public.aop_court_sync_jobs (
 run_day date not null, cnr text not null check(cnr ~ '^[A-Z]{4}[0-9]{12}$'),
 state text not null default 'reserved' check(state in ('reserved','queued','failed','detail_started','updated','unchanged','not_confirmed')),
 reserved_at timestamptz not null default now(), finished_at timestamptz, new_date date, changed_offices integer not null default 0,
 primary key(run_day,cnr)
);
alter table public.aop_court_sync_config enable row level security;
alter table public.aop_court_sync_days enable row level security;
alter table public.aop_court_sync_jobs enable row level security;
revoke all on public.aop_court_sync_config,public.aop_court_sync_days,public.aop_court_sync_jobs from anon,authenticated;
grant select,insert,update on public.aop_court_sync_config,public.aop_court_sync_days,public.aop_court_sync_jobs to service_role;
do $$ begin
 if not exists(select 1 from vault.secrets where name='aop_court_sync_scheduler_token') then
 perform vault.create_secret(replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-',''),'aop_court_sync_scheduler_token','Server-only court sync scheduler credential');
 end if;
end $$;
create function public.aop_court_sync_auth(p_token text) returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(length(p_token)=64 and exists(select 1 from vault.decrypted_secrets where name='aop_court_sync_scheduler_token' and decrypted_secret=p_token),false)
$$;
revoke all on function public.aop_court_sync_auth(text) from public,anon,authenticated;
grant execute on function public.aop_court_sync_auth(text) to service_role;
create function public.aop_court_sync_claim() returns text[] language plpgsql security invoker set search_path='' as $$
declare d date:=(now() at time zone 'Asia/Kolkata')::date; t time:=(now() at time zone 'Asia/Kolkata')::time; conf public.aop_court_sync_config%rowtype; cnrs text[]; n integer;
begin
 if t<time '19:00' or t>=time '19:05' then return '{}'::text[]; end if;
 select * into conf from public.aop_court_sync_config where id=true for update;
 if not conf.enabled or conf.trial_expires_at is null or conf.trial_expires_at<=now() or conf.free_budget_paise<200 then return '{}'::text[]; end if;
 insert into public.aop_court_sync_days(run_day) values(d) on conflict do nothing;
 if not found then return '{}'::text[]; end if;
 n:=least(conf.daily_limit,conf.free_budget_paise/200);
 select coalesce(array_agg(x.cnr),'{}'::text[]) into cnrs from (
  select distinct upper(c->>'cino') as cnr
  from public.practice_state p cross join lateral jsonb_array_elements(case when jsonb_typeof(p.data->'ecourtCases')='array' then p.data->'ecourtCases' else '[]'::jsonb end) c
  where c->>'date_next_list'=d::text and coalesce(c->>'date_of_decision','') in ('','0000-00-00')
  and upper(c->>'cino') ~ '^[A-Z]{4}[0-9]{12}$'
  and not exists(select 1 from public.aop_admin_blocks b where b.user_id=p.user_id)
  order by cnr limit n
 ) x;
 insert into public.aop_court_sync_jobs(run_day,cnr) select d,unnest(cnrs);
 update public.aop_court_sync_config set free_budget_paise=free_budget_paise-200*cardinality(cnrs) where id=true;
 update public.aop_court_sync_days set reserved_count=cardinality(cnrs) where run_day=d;
 return cnrs;
end $$;
revoke all on function public.aop_court_sync_claim() from public,anon,authenticated;
grant execute on function public.aop_court_sync_claim() to service_role;
create function public.aop_court_sync_apply(p_cnr text,p_day date,p_next date) returns integer language plpgsql security invoker set search_path='' as $$
declare r record; count_changed integer:=0; new_cases jsonb;
begin
 if p_day<>(now() at time zone 'Asia/Kolkata')::date or p_next<=p_day or p_next>p_day+interval '10 years' then return 0; end if;
 perform 1 from public.aop_court_sync_jobs where cnr=p_cnr and run_day=p_day and state='detail_started' for update;
 if not found then return 0; end if;
 for r in select p.user_id,p.data from public.practice_state p
 where exists(select 1 from jsonb_array_elements(case when jsonb_typeof(p.data->'ecourtCases')='array' then p.data->'ecourtCases' else '[]'::jsonb end) c where upper(c->>'cino')=p_cnr and c->>'date_next_list'=p_day::text and coalesce(c->>'date_of_decision','') in ('','0000-00-00'))
 and not exists(select 1 from public.aop_admin_blocks b where b.user_id=p.user_id) for update loop
  select jsonb_agg(case when upper(c->>'cino')=p_cnr and c->>'date_next_list'=p_day::text and coalesce(c->>'date_of_decision','') in ('','0000-00-00') then
   c||jsonb_build_object('date_next_list',p_next::text,'courtSyncAt',now(),'courtSyncSource','eCourtsIndia Partner API',
     'officeTimelineV1',(case when jsonb_typeof(c->'officeTimelineV1')='array' then c->'officeTimelineV1' else '[]'::jsonb end)||jsonb_build_array(jsonb_build_object('at',now(),'kind','Court date synchronized','changes',jsonb_build_array(jsonb_build_object('label','Next hearing','before',p_day::text,'after',p_next::text)))))
   else c end order by ord) into new_cases from jsonb_array_elements(r.data->'ecourtCases') with ordinality j(c,ord);
  update public.practice_state set data=jsonb_set(data,'{ecourtCases}',new_cases),revision=revision+1,updated_at=now() where user_id=r.user_id;
  count_changed:=count_changed+1;
 end loop;
 update public.aop_court_sync_jobs set state=case when count_changed>0 then 'updated' else 'unchanged' end,new_date=p_next,changed_offices=count_changed,finished_at=now() where cnr=p_cnr and run_day=p_day;
 return count_changed;
end $$;
revoke all on function public.aop_court_sync_apply(text,date,date) from public,anon,authenticated;
grant execute on function public.aop_court_sync_apply(text,date,date) to service_role;
-- Execute once at 19:00 IST; limited free status processing only at 19:05, 19:10, 19:20.
select cron.schedule('aop-court-sync-daily','30,35,40,50 13 * * *',$job$
 select net.http_post(
   url:='https://bucwzyettrqfudcmmzlt.supabase.co/functions/v1/automatic-court-sync',
   headers:=jsonb_build_object('Content-Type','application/json','x-court-sync-token',(select decrypted_secret from vault.decrypted_secrets where name='aop_court_sync_scheduler_token')),
   body:='{}'::jsonb,timeout_milliseconds:=10000
 );
$job$);