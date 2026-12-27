-- Extend existing text shares. Never grant directory access, a public URL or write access.
alter table public.case_brief_shares
 add column document_path text,
 add column document_id uuid,
 add constraint case_brief_single_object check (
 (document_path is null and document_id is null) or
 (document_path is not null and document_id is not null
 and split_part(document_path,'/',1)=owner_id::text
 and length(document_path)<=1024 and document_path ~ '^[0-9a-f-]+/[A-Z0-9]{16}/[A-Za-z0-9_.-]+[.](pdf|jpg|png)$'));
grant insert(document_path, document_id) on public.case_brief_shares to authenticated;
create index case_brief_doc_access on public.case_brief_shares(document_id,recipient_id,expires_at) where document_id is not null;
create function public.check_brief_document() returns trigger language plpgsql security invoker set search_path='' as $fn$
begin
 if new.document_id is not null and not exists (
  select 1 from storage.objects o where o.id=new.document_id and o.bucket_id='case-documents'
  and o.name=new.document_path and o.owner_id=auth.uid()::text
 ) then raise exception 'Document not available'; end if;
 return new;
end
$fn$;
revoke all on function public.check_brief_document() from public,anon,authenticated;
create trigger brief_existing_file before insert on public.case_brief_shares for each row execute function public.check_brief_document();
create policy case_shared_download on storage.objects for select to authenticated using (
 bucket_id='case-documents' and (select storage.allow_only_operation('storage.object.get_authenticated'))
 and exists (select 1 from public.case_brief_shares s
 where s.document_id=objects.id and s.document_path=objects.name and s.owner_id::text=objects.owner_id
 and s.recipient_id=(select auth.uid()) and s.expires_at>now()));
