-- Bulut proje yedeği (yedek/yedek.js). Özel kova: herkese açık bağlantı yok, her kullanıcı yalnız kendi klasörünü görür.
-- Bir kullanıcının en çok 9 dosyası olabilir: <uid>/son.gz, <uid>/once.gz, <uid>/gun-0.gz … gun-6.gz (ad kuralı politikada).
-- Dosya başına en çok 15 MB (istemci de aynı sınırı uygular). Hesap silinince hesap-sil fonksiyonu klasörü siler.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('yedek', 'yedek', false, 15728640, array['application/gzip', 'application/json'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists yedek_oku on storage.objects;
drop policy if exists yedek_ekle on storage.objects;
drop policy if exists yedek_guncelle on storage.objects;
drop policy if exists yedek_sil on storage.objects;

create policy yedek_oku on storage.objects for select to authenticated
  using (bucket_id = 'yedek' and name ~ ('^' || (select auth.uid())::text || '/(son|once|gun-[0-6])\.gz$'));
create policy yedek_ekle on storage.objects for insert to authenticated
  with check (bucket_id = 'yedek' and name ~ ('^' || (select auth.uid())::text || '/(son|once|gun-[0-6])\.gz$'));
create policy yedek_guncelle on storage.objects for update to authenticated
  using (bucket_id = 'yedek' and name ~ ('^' || (select auth.uid())::text || '/(son|once|gun-[0-6])\.gz$'))
  with check (bucket_id = 'yedek' and name ~ ('^' || (select auth.uid())::text || '/(son|once|gun-[0-6])\.gz$'));
create policy yedek_sil on storage.objects for delete to authenticated
  using (bucket_id = 'yedek' and name ~ ('^' || (select auth.uid())::text || '/(son|once|gun-[0-6])\.gz$'));
