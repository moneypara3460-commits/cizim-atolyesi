-- Testçi deneme uzatması (5 Aralık 2026, canlıya doğrudan uygulanmıştı; depo ile canlı aynı olsun diye eklendi).
-- deneme_uzatma: e-posta SHA-256 özeti → deneme bitiş tarihi. handle_new_user yeni hesapta bu tarihi de dikkate alır.
-- NOT: Testçi e-posta listesi KASITLI OLARAK buraya yazılmadı (depo herkese açık; KVKK). Liste yalnız canlıda,
-- özet olarak tutulur. Yeni testçi eklemek için e-postalar depoya değil, doğrudan SQL ile girilir.
create table if not exists public.deneme_uzatma (email_hash text primary key, bitis timestamptz not null);
alter table public.deneme_uzatma enable row level security;
revoke all on public.deneme_uzatma from anon, authenticated;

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
