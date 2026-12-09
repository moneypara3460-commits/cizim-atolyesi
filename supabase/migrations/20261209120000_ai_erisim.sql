-- Yapay zekâya kim erişebilir (bütün AI fonksiyonları için tek kural):
--   'yonetici' : public.ai_yonetici (uygulama sahibi; sınırsız)
--   'ucretli'  : etkin Google Play aboneliği ya da kapalı test kullanıcısı (deneme_uzatma süresince)
--   'deneme'   : deneme süresi sürüyor
--   'kapali'   : hiçbiri (AI kapalı; uygulamanın geri kalanı çalışır)
create or replace function public.ai_erisim(p_uid uuid)
returns text language sql stable security definer set search_path to '' as $$
  select case
    when exists (select 1 from public.ai_yonetici y where y.uid = p_uid) then 'yonetici'
    when exists (
      select 1 from public.subscriptions s
      where s.user_id = p_uid and not s.superseded and s.expires_at > now()
        and s.state in ('SUBSCRIPTION_STATE_ACTIVE','SUBSCRIPTION_STATE_IN_GRACE_PERIOD','SUBSCRIPTION_STATE_CANCELED'))
      or exists (
      select 1 from public.profiles p join public.deneme_uzatma x
        on x.email_hash = encode(sha256(convert_to(lower(coalesce(p.email, '')), 'UTF8')), 'hex')
      where p.id = p_uid and x.bitis > now()) then 'ucretli'
    when exists (select 1 from public.profiles p where p.id = p_uid and p.trial_ends_at > now()) then 'deneme'
    else 'kapali'
  end
$$;
revoke all on function public.ai_erisim(uuid) from public, anon, authenticated;

-- AI Mühendis günlük soru hakkı aynı kuralı kullanır.
create or replace function public.ai_muhendis_hak(p_uid uuid, p_yeni_soru boolean, p_deneme_soru int, p_ucretli_soru int, p_sinirsiz boolean default false)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare e text; sinirsiz boolean; lim int; v_who text; adet int; durum text;
begin
  e := public.ai_erisim(p_uid);
  sinirsiz := p_sinirsiz or e = 'yonetici';
  if not sinirsiz and e = 'kapali' then return jsonb_build_object('izin', false, 'durum', 'kapali', 'kalan', 0, 'sinirsiz', false); end if;
  durum := case when sinirsiz or e = 'ucretli' then 'ucretli' else 'deneme' end;
  lim := case when durum = 'ucretli' then p_ucretli_soru else p_deneme_soru end;
  v_who := left('msoru:' || p_uid::text, 80);
  perform pg_advisory_xact_lock(hashtext(v_who || current_date::text));
  select coalesce(sum(u.n), 0) into adet from public.ai_usage u where u.day = current_date and u.who = v_who;
  if p_yeni_soru then
    if not sinirsiz and adet >= lim then return jsonb_build_object('izin', false, 'durum', durum, 'kalan', 0, 'sinirsiz', false); end if;
    insert into public.ai_usage as u (day, who, n) values (current_date, v_who, 1)
      on conflict (day, who) do update set n = u.n + 1;
    adet := adet + 1;
  end if;
  return jsonb_build_object('izin', true, 'durum', durum, 'kalan', case when sinirsiz then 999 else greatest(lim - adet, 0) end, 'sinirsiz', sinirsiz);
end $$;
revoke all on function public.ai_muhendis_hak(uuid, boolean, int, int, boolean) from public, anon, authenticated;
