create table public.fee_receipt_delivery (
 user_id uuid not null references auth.users(id) on delete cascade,
 invoice_id text not null check (length(invoice_id) between 1 and 80),
 event_id uuid not null,
 channel text not null check (channel in ('whatsapp','sms')),
 status text not null default 'claimed' check (status in ('claimed','accepted','rejected','unknown')),
 created_at timestamptz not null default now(),
 primary key(user_id,event_id,channel)
);
alter table public.fee_receipt_delivery enable row level security;
revoke all on public.fee_receipt_delivery from public,anon,authenticated;
grant select,insert,update on public.fee_receipt_delivery to service_role;
create index fee_receipt_delivery_created_idx on public.fee_receipt_delivery(created_at);
create or replace function public.claim_fee_receipt_delivery(p_user uuid,p_invoice text,p_event uuid,p_channel text)
returns text language plpgsql security invoker set search_path='' as $$
declare prior text;
begin
 if p_channel not in ('whatsapp','sms') then return 'invalid'; end if;
 perform pg_catalog.pg_advisory_xact_lock(981147,1);
 select status into prior from public.fee_receipt_delivery where user_id=p_user and event_id=p_event and channel=p_channel;
 if found then return prior; end if;
 if (select count(*) from public.fee_receipt_delivery where created_at >= now()-interval '24 hours') >= 50
 or (select count(*) from public.fee_receipt_delivery where user_id=p_user and created_at>=now()-interval '24 hours') >= 20
 or (select count(*) from public.fee_receipt_delivery where user_id=p_user and invoice_id=p_invoice and created_at>=now()-interval '24 hours') >= 6 then return 'limited'; end if;
 insert into public.fee_receipt_delivery(user_id,invoice_id,event_id,channel) values(p_user,p_invoice,p_event,p_channel);
 return 'reserved';
end; $$;
revoke all on function public.claim_fee_receipt_delivery(uuid,text,uuid,text) from public,anon,authenticated;
grant execute on function public.claim_fee_receipt_delivery(uuid,text,uuid,text) to service_role;