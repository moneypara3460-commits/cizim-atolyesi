-- KVKK saklama-imha: süresi dolan kişisel verileri her gece siler (gizlilik ve hesap silme sayfalarında yazan süreler).
--   ai_usage           : 90 gün (kullanım sınırı yalnız o gün için gerekir; kimlikli sayaçlar süresiz kalmasın)
--   deneme_kullanildi  : 2 yıl (silinen hesabın e-posta özeti; deneme tekrarını önleme amacı)
--   deneme_uzatma      : bitiş tarihinden 30 gün sonra (testçi uzatması amacını yitirir)
--   guvenlik_olaylari  : 30 gün (zaten guvenlik_rapor saatlik siler; burada da güvence)
-- Geri dönüş (rollback): select cron.unschedule(jobid) from cron.job where jobname = 'kvkk-saklama';
--                        drop function if exists public.kvkk_saklama();
-- Silinen satırlar geri gelmez; ilk çalıştırmadan önce sayılar kvkk_saklama_onizle() ile görülebilir.
create or replace function public.kvkk_saklama_onizle()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'ai_usage', (select count(*) from public.ai_usage where day < current_date - 90),
    'deneme_kullanildi', (select count(*) from public.deneme_kullanildi where at < now() - interval '2 years'),
    'deneme_uzatma', (select count(*) from public.deneme_uzatma where bitis < now() - interval '30 days'),
    'guvenlik_olaylari', (select count(*) from public.guvenlik_olaylari where at < now() - interval '30 days'))
$$;

create or replace function public.kvkk_saklama()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare a int; b int; c int; d int;
begin
  delete from public.ai_usage where day < current_date - 90;                         get diagnostics a = row_count;
  delete from public.deneme_kullanildi where at < now() - interval '2 years';       get diagnostics b = row_count;
  delete from public.deneme_uzatma where bitis < now() - interval '30 days';        get diagnostics c = row_count;
  delete from public.guvenlik_olaylari where at < now() - interval '30 days';       get diagnostics d = row_count;
  return jsonb_build_object('ai_usage', a, 'deneme_kullanildi', b, 'deneme_uzatma', c, 'guvenlik_olaylari', d);
end $$;

revoke execute on function public.kvkk_saklama() from public, anon, authenticated;
revoke execute on function public.kvkk_saklama_onizle() from public, anon, authenticated;
grant execute on function public.kvkk_saklama() to service_role;
grant execute on function public.kvkk_saklama_onizle() to service_role;

-- her gece 03:17 (UTC); aynı adla tekrar kurulursa önceki iş kaldırılır
select cron.unschedule(jobid) from cron.job where jobname = 'kvkk-saklama';
select cron.schedule('kvkk-saklama', '17 3 * * *', 'select public.kvkk_saklama()');
