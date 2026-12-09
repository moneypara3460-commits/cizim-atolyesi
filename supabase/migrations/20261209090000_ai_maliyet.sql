-- Yapay zekâ maliyet kaydı ve bütçe koruması (AI Mühendis).
-- Her yapay zekâ çağrısının token sayıları ve dolar karşılığı kaydedilir; günlük kişi ve toplam dolar sınırı buradan
-- denetlenir. Bakiye bittiğinde ya da toplam bütçe dolduğunda güvenlik nöbetçisi sahibine e-posta atar.

create table if not exists public.ai_maliyet (
  id bigserial primary key,
  at timestamptz not null default now(),
  uid uuid,
  tur text not null,          -- 'muhendis' vb.
  model text not null,
  seviye text,                -- hizli | normal | guclu
  giris int not null default 0,
  yazma int not null default 0,   -- önbelleğe yazılan giriş tokenı
  okuma int not null default 0,   -- önbellekten okunan giriş tokenı
  cikis int not null default 0,
  usd numeric(12, 6) not null default 0
);
create index if not exists ai_maliyet_at on public.ai_maliyet (at);
create index if not exists ai_maliyet_uid_at on public.ai_maliyet (uid, at);
alter table public.ai_maliyet enable row level security;
revoke all on public.ai_maliyet from anon, authenticated;

-- Çağrıdan önce: kişinin ve herkesin bugünkü harcaması sınırın altında mı. Dönüş: 'tamam' | 'kisi' | 'toplam'.
create or replace function public.ai_butce_kontrol(p_uid uuid, p_kisi_usd numeric, p_toplam_usd numeric)
returns text language plpgsql security definer set search_path to '' as $$
declare kisi numeric; toplam numeric;
begin
  select coalesce(sum(usd), 0) into toplam from public.ai_maliyet where at >= date_trunc('day', now());
  if toplam >= p_toplam_usd then
    if not exists (select 1 from public.guvenlik_olaylari where tur = 'ai_butce_doldu' and at >= date_trunc('day', now())) then
      insert into public.guvenlik_olaylari (tur, kim, detay) values ('ai_butce_doldu', 'sistem', 'günlük toplam ' || round(toplam, 2) || ' USD');
    end if;
    return 'toplam';
  end if;
  select coalesce(sum(usd), 0) into kisi from public.ai_maliyet where uid = p_uid and at >= date_trunc('day', now());
  if kisi >= p_kisi_usd then
    insert into public.guvenlik_olaylari (tur, kim, detay) values ('ai_kisi_butce', left('muhendis:' || p_uid::text, 80), 'kişi günlük ' || round(kisi, 2) || ' USD');
    return 'kisi';
  end if;
  return 'tamam';
end $$;
revoke all on function public.ai_butce_kontrol(uuid, numeric, numeric) from public, anon, authenticated;

-- Güvenlik raporu: bakiye bitti / bütçe doldu olayı tek başına da e-posta sebebidir
create or replace function public.guvenlik_rapor(p_test boolean default false)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare
  olaylar jsonb; olay_say integer; yeni_hesap integer; son timestamptz; esik boolean; acil boolean;
begin
  delete from public.guvenlik_olaylari where at < now() - interval '30 days';
  delete from public.ai_maliyet where at < now() - interval '180 days';
  select coalesce(jsonb_object_agg(tur, c), '{}'::jsonb), coalesce(sum(c), 0)::int into olaylar, olay_say
    from (select tur, count(*) c from public.guvenlik_olaylari where at > now() - interval '1 hour' group by tur) s;
  select count(*)::int into yeni_hesap from auth.users where created_at > now() - interval '1 hour';
  acil := olaylar ? 'ai_bakiye_bitti' or olaylar ? 'ai_butce_doldu';
  esik := olay_say >= 10 or yeni_hesap >= 20 or acil;
  select son_gonderim into son from public.guvenlik_bildirim where id = 1 for update;
  if (esik or p_test) and (son is null or son < now() - interval '55 minutes') then
    update public.guvenlik_bildirim set son_gonderim = now() where id = 1;
    return jsonb_build_object('gonder', true, 'test', p_test and not esik, 'olaylar', olaylar, 'olay_say', olay_say, 'yeni_hesap', yeni_hesap,
      'ai_bugun_usd', (select round(coalesce(sum(usd), 0), 2) from public.ai_maliyet where at >= date_trunc('day', now())));
  end if;
  return jsonb_build_object('gonder', false, 'olay_say', olay_say, 'yeni_hesap', yeni_hesap);
end $$;

-- Yönetici hesapları (uygulama sahibi): AI sınırsız. Kimlik eklemek: insert into public.ai_yonetici values ('<uuid>');
create table if not exists public.ai_yonetici (uid uuid primary key);
alter table public.ai_yonetici enable row level security;
revoke all on public.ai_yonetici from anon, authenticated;

-- AI Mühendis hakkı: yalnız ücretli abonelik ya da deneme süresi. Günlük SORU sınırı (araç turları soru sayılmaz).
-- p_yeni_soru: bu istek yeni bir sorunun ilk çağrısı mı. p_sinirsiz ya da ai_yonetici: sınırsız.
-- Dönüş: { izin, durum: 'ucretli' | 'deneme' | 'kapali', kalan, sinirsiz }
create or replace function public.ai_muhendis_hak(p_uid uuid, p_yeni_soru boolean, p_deneme_soru int, p_ucretli_soru int, p_sinirsiz boolean default false)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare paid boolean; trial boolean; sinirsiz boolean; lim int; v_who text; adet int; durum text;
begin
  sinirsiz := p_sinirsiz or exists (select 1 from public.ai_yonetici y where y.uid = p_uid);
  paid := sinirsiz or exists (
    select 1 from public.subscriptions s
    where s.user_id = p_uid and not s.superseded and s.expires_at > now()
      and s.state in ('SUBSCRIPTION_STATE_ACTIVE','SUBSCRIPTION_STATE_IN_GRACE_PERIOD','SUBSCRIPTION_STATE_CANCELED'))
    -- kapalı test kullanıcıları (deneme_uzatma listesi): uzatma süresince ücretli gibi
    or exists (
    select 1 from public.profiles p join public.deneme_uzatma x
      on x.email_hash = encode(sha256(convert_to(lower(coalesce(p.email, '')), 'UTF8')), 'hex')
    where p.id = p_uid and x.bitis > now());
  trial := exists (select 1 from public.profiles p where p.id = p_uid and p.trial_ends_at > now());
  if not paid and not trial then return jsonb_build_object('izin', false, 'durum', 'kapali', 'kalan', 0, 'sinirsiz', false); end if;
  durum := case when paid then 'ucretli' else 'deneme' end;
  lim := case when paid then p_ucretli_soru else p_deneme_soru end;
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
