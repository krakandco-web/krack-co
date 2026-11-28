begin;

create table public.site_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.site_settings enable row level security;
revoke all on public.site_settings from anon, authenticated;
grant all on public.site_settings to service_role;
grant select on public.site_settings to anon, authenticated;
grant insert, update, delete on public.site_settings to authenticated;

create policy public_site_settings on public.site_settings
  for select to anon, authenticated using (true);

create policy admin_manage on public.site_settings
  to authenticated
  using ((select public.is_store_admin()))
  with check ((select public.is_store_admin()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-media', 'site-media', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy admin_site_media on storage.objects for all to authenticated
using (bucket_id = 'site-media' and (select public.is_store_admin()))
with check (bucket_id = 'site-media' and (select public.is_store_admin()));

commit;
