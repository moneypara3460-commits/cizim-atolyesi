-- Kapalı test kullanıcılarının deneme süresi uzatması (5 Aralık 2026'da uygulandı; depoya kayıt için).
-- E-postalar açık tutulmaz: yalnız SHA-256 özeti. Liste uygulamadan okunamaz (RLS açık, politika yok).
-- Uzatılacak e-postaların özetleri bu dosyada değil, veritabanında tutulur.
create table if not exists public.deneme_uzatma (email_hash text primary key, bitis timestamptz not null);
alter table public.deneme_uzatma enable row level security;
revoke all on public.deneme_uzatma from anon, authenticated;

-- Yeni hesap: listedeyse deneme süresi listedeki tarihe kadar (7 günlük denemeden uzunsa)
create or replace function public.handle_new_user()
 returns trigger language plpgsql security definer set search_path to ''
as $function$
declare h text := encode(sha256(convert_to(lower(coalesce(new.email, '')), 'UTF8')), 'hex');
        u timestamptz := (select x.bitis from public.deneme_uzatma x where x.email_hash = h);
begin
  insert into public.profiles (id, email, trial_ends_at)
  values (new.id, new.email,
          greatest(case when exists (select 1 from public.deneme_kullanildi d where d.email_hash = h) then now() else now() + interval '7 days' end,
                   coalesce(u, '-infinity'::timestamptz)))
  on conflict (id) do nothing;
  return new;
end $function$;
