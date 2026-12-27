-- Private notice receipt storage; existing office JSON remains unchanged.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('notice-receipts','notice-receipts',false,5242880,array['application/pdf','image/jpeg','image/png'])
on conflict (id) do nothing;

create policy "notice_receipts_read_own" on storage.objects for select to authenticated using (
 bucket_id='notice-receipts' and (select auth.uid())::text=split_part(name,'/',1)
 and array_length(string_to_array(name,'/'),1)=3
 and exists (select 1 from public.practice_state p
 cross join lateral jsonb_array_elements(case when jsonb_typeof(p.data::jsonb #> '{legalWorkspaceV1,notice}')='array' then p.data::jsonb #> '{legalWorkspaceV1,notice}' else '[]'::jsonb end) n
 where p.user_id=(select auth.uid()) and n->>'id'=split_part(storage.objects.name,'/',2))
);
create policy "notice_receipts_upload_own" on storage.objects for insert to authenticated with check (
 bucket_id='notice-receipts' and (select auth.uid())::text=split_part(name,'/',1)
 and array_length(string_to_array(name,'/'),1)=3
 and split_part(name,'/',3) ~ '^[A-Za-z0-9_-]+__[A-Za-z0-9_.-]+\.(pdf|jpg|png)$'
 and (select aop_billing_internal.can_write_current())
 and exists (select 1 from public.practice_state p
 cross join lateral jsonb_array_elements(case when jsonb_typeof(p.data::jsonb #> '{legalWorkspaceV1,notice}')='array' then p.data::jsonb #> '{legalWorkspaceV1,notice}' else '[]'::jsonb end) n
 where p.user_id=(select auth.uid()) and n->>'id'=split_part(storage.objects.name,'/',2))
);
create policy "notice_receipts_delete_own" on storage.objects for delete to authenticated using (
 bucket_id='notice-receipts' and (select auth.uid())::text=split_part(name,'/',1)
 and array_length(string_to_array(name,'/'),1)=3
 and (select aop_billing_internal.can_write_current())
 and exists (select 1 from public.practice_state p
 cross join lateral jsonb_array_elements(case when jsonb_typeof(p.data::jsonb #> '{legalWorkspaceV1,notice}')='array' then p.data::jsonb #> '{legalWorkspaceV1,notice}' else '[]'::jsonb end) n
 where p.user_id=(select auth.uid()) and n->>'id'=split_part(storage.objects.name,'/',2))
);