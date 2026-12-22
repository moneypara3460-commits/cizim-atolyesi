-- AI Mühendis: cevap alınamayan soru (ağ hatası, Anthropic hatası, bakiye bitti) kullanıcının günlük soru hakkından düşmesin.
-- ai_muhendis_hak soruyu baştan sayar; çağrı başarısızsa ayrılmış bütçe satırı burada silinir ve aynı anda bir soru geri verilir.
-- Yalnız gerçekten silinen "muhendis" satırı için (aynı çağrı iki kez iade edilmez); sayı 0'ın altına inmez.
create or replace function public.ai_butce_kapat(p_id bigint, p_ok boolean, p_model text, p_seviye text,
  p_giris int, p_yazma int, p_okuma int, p_cikis int, p_usd numeric)
returns void language plpgsql security definer set search_path to '' as $$
declare v_uid uuid; v_tur text; v_gun date;
begin
  if p_ok then
    update public.ai_maliyet set model = left(coalesce(p_model, '?'), 60), seviye = p_seviye, giris = greatest(coalesce(p_giris, 0), 0),
      yazma = greatest(coalesce(p_yazma, 0), 0), okuma = greatest(coalesce(p_okuma, 0), 0), cikis = greatest(coalesce(p_cikis, 0), 0),
      usd = greatest(coalesce(p_usd, 0), 0), ayrilmis = false
    where id = p_id and ayrilmis;
  else
    delete from public.ai_maliyet where id = p_id and ayrilmis returning uid, tur, at::date into v_uid, v_tur, v_gun;
    if v_tur = 'muhendis' then
      update public.ai_usage set n = greatest(n - 1, 0) where day = v_gun and who = left('msoru:' || v_uid::text, 80);
    end if;
  end if;
end $$;
revoke all on function public.ai_butce_kapat(bigint, boolean, text, text, int, int, int, int, numeric) from public, anon, authenticated;
grant execute on function public.ai_butce_kapat(bigint, boolean, text, text, int, int, int, int, numeric) to service_role;
