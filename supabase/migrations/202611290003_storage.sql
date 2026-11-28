insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('product-media','product-media',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy admin_product_media on storage.objects for all to authenticated
using (bucket_id = 'product-media' and (select public.is_store_admin()))
with check (bucket_id = 'product-media' and (select public.is_store_admin()));
