-- AI Mühendis: cevap üretilemeyen soru (ağ, bakiye, boş yanıt, bütçe) kullanıcının günlük hakkından düşmesin.
-- ai_muhendis_hak soruyu baştan sayar; istek başarısızsa sunucu bu fonksiyonla bir soruyu geri verir (0'ın altına inmez).
create or replace function public.ai_muhendis_iade(p_uid uuid)
returns void language sql security definer set search_path to '' as $$
  update public.ai_usage set n = greatest(n - 1, 0)
  where day = current_date and who = left('msoru:' || p_uid::text, 80);
$$;
revoke all on function public.ai_muhendis_iade(uuid) from public, anon, authenticated;
grant execute on function public.ai_muhendis_iade(uuid) to service_role;
