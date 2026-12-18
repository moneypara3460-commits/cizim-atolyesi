-- 18 Aralık 2026 — güvenlik: yapay zekâ dolar bütçesinde yarış (TOCTOU) kapatıldı.
-- Eski akış: ai_butce_kontrol() bugünkü harcamaya bakar → çağrı yapılır → maliyet SONRA yazılır. Aynı anda gelen N istek
-- kontrolü birlikte geçer (henüz hiçbiri yazılmadı): kişi ya da günlük toplam bütçe N katına kadar aşılabilir.
-- Yeni akış: ai_butce_ayir() tek kilitle (gün başına) kontrol eder ve aynı anda tahmini maliyeti "ayrılmış" satır olarak
-- yazar; çağrı bitince satır gerçek maliyetle güncellenir (ai_butce_kapat), çağrı başarısızsa silinir. Uçuştaki istekler
-- bütçede sayılır. Sıralı kullanımda davranış eskisiyle aynıdır (harcama sınırın altındaysa izin).
-- ai_butce_kontrol() eski fonksiyonlar dağıtılana kadar çalışsın diye silinmez.

alter table public.ai_maliyet add column if not exists ayrilmis boolean not null default false;

create or replace function public.ai_butce_ayir(p_uid uuid, p_kisi_usd numeric, p_toplam_usd numeric, p_tahmin_usd numeric, p_tur text)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare kisi numeric; toplam numeric; v_id bigint; v_tahmin numeric;
begin
  if p_uid is null or p_tur !~ '^[a-z_]{1,20}$' then return jsonb_build_object('durum', 'hata'); end if;
  v_tahmin := greatest(coalesce(p_tahmin_usd, 0), 0.001);
  -- bütçe denetimleri gün başına sıraya girer (kısa: iki toplam ve bir ekleme)
  perform pg_advisory_xact_lock(hashtext('ai_butce:' || current_date::text));
  select coalesce(sum(usd), 0) into toplam from public.ai_maliyet where at >= date_trunc('day', now());
  if toplam >= p_toplam_usd then
    if not exists (select 1 from public.guvenlik_olaylari where tur = 'ai_butce_doldu' and at >= date_trunc('day', now())) then
      insert into public.guvenlik_olaylari (tur, kim, detay) values ('ai_butce_doldu', 'sistem', 'günlük toplam ' || round(toplam, 2) || ' USD');
    end if;
    return jsonb_build_object('durum', 'toplam');
  end if;
  select coalesce(sum(usd), 0) into kisi from public.ai_maliyet where uid = p_uid and at >= date_trunc('day', now());
  if kisi >= p_kisi_usd then
    insert into public.guvenlik_olaylari (tur, kim, detay) values ('ai_kisi_butce', left(p_tur || ':' || p_uid::text, 80), 'kişi günlük ' || round(kisi, 2) || ' USD');
    return jsonb_build_object('durum', 'kisi');
  end if;
  insert into public.ai_maliyet (uid, tur, model, seviye, usd, ayrilmis) values (p_uid, p_tur, 'ayrildi', null, v_tahmin, true) returning id into v_id;
  return jsonb_build_object('durum', 'tamam', 'id', v_id);
end $$;
revoke all on function public.ai_butce_ayir(uuid, numeric, numeric, numeric, text) from public, anon, authenticated;
grant execute on function public.ai_butce_ayir(uuid, numeric, numeric, numeric, text) to service_role;

-- Çağrı bitti: ayrılmış satır gerçek maliyetle güncellenir; p_ok false ise (çağrı başarısız, ücret yok) silinir.
create or replace function public.ai_butce_kapat(p_id bigint, p_ok boolean, p_model text, p_seviye text,
  p_giris int, p_yazma int, p_okuma int, p_cikis int, p_usd numeric)
returns void language plpgsql security definer set search_path to '' as $$
begin
  if p_ok then
    update public.ai_maliyet set model = left(coalesce(p_model, '?'), 60), seviye = p_seviye, giris = greatest(coalesce(p_giris, 0), 0),
      yazma = greatest(coalesce(p_yazma, 0), 0), okuma = greatest(coalesce(p_okuma, 0), 0), cikis = greatest(coalesce(p_cikis, 0), 0),
      usd = greatest(coalesce(p_usd, 0), 0), ayrilmis = false
    where id = p_id and ayrilmis;
  else
    delete from public.ai_maliyet where id = p_id and ayrilmis;
  end if;
end $$;
revoke all on function public.ai_butce_kapat(bigint, boolean, text, text, int, int, int, int, numeric) from public, anon, authenticated;
grant execute on function public.ai_butce_kapat(bigint, boolean, text, text, int, int, int, int, numeric) to service_role;
