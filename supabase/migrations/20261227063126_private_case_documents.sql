insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('case-documents','case-documents',false,5242880,array['application/pdf','image/jpeg','image/png'])
on conflict (id) do nothing;

create policy "case_documents_read_own" on storage.objects for select to authenticated using (
 bucket_id='case-documents' and (select auth.uid())::text=split_part(name,'/',1)
 and array_length(string_to_array(name,'/'),1)=3
 and exists (select 1 from public.practice_state p cross join lateral jsonb_array_elements(case when jsonb_typeof(p.data->'ecourtCases')='array' then p.data->'ecourtCases' else '[]'::jsonb end) c where p.user_id=(select auth.uid()) and upper(c->>'cino')=split_part(storage.objects.name,'/',2))
);
create policy "case_documents_upload_own" on storage.objects for insert to authenticated with check (
 bucket_id='case-documents' and (select auth.uid())::text=split_part(name,'/',1)
 and array_length(string_to_array(name,'/'),1)=3 and split_part(name,'/',2) ~ '^[A-Z0-9]{16}$'
 and split_part(name,'/',3) ~ '^(pleadings|evidence|orders|notices|judgments|other)\.[0-9a-f-]{36}\.[A-Za-z0-9_-]*\.[A-Za-z0-9_-]+\.(pdf|jpg|png)$'
 and (select aop_billing_internal.can_write_current())
 and exists (select 1 from public.practice_state p cross join lateral jsonb_array_elements(case when jsonb_typeof(p.data->'ecourtCases')='array' then p.data->'ecourtCases' else '[]'::jsonb end) c where p.user_id=(select auth.uid()) and upper(c->>'cino')=split_part(storage.objects.name,'/',2))
);
create policy "case_documents_delete_own" on storage.objects for delete to authenticated using (
 bucket_id='case-documents' and (select auth.uid())::text=split_part(name,'/',1)
 and array_length(string_to_array(name,'/'),1)=3
 and (select aop_billing_internal.can_write_current())
 and exists (select 1 from public.practice_state p cross join lateral jsonb_array_elements(case when jsonb_typeof(p.data->'ecourtCases')='array' then p.data->'ecourtCases' else '[]'::jsonb end) c where p.user_id=(select auth.uid()) and upper(c->>'cino')=split_part(storage.objects.name,'/',2))
);