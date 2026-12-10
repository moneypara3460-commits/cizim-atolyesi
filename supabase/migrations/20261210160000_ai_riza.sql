-- KVKK m.9/6-a: yapay zekâ isteği için yurt dışına (ABD, Anthropic) aktarıma verilen açık rızanın kaydı.
-- Anthropic, KVKK standart sözleşmesini imzalamadığı için bu aktarım kullanıcının açık rızasına dayanır; rızanın
-- hangi metne (sürüm) ve ne zaman verildiğini / geri alındığını ispat yükü veri sorumlusundadır.
-- Yalnız kimlik + metin sürümü + durum + zaman tutulur (içerik yok). Hesap silinince satırlar da silinir (cascade).
create table if not exists public.ai_riza (
  id bigserial primary key,
  uid uuid not null references auth.users (id) on delete cascade,
  surum text not null check (surum ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}[a-z]?$'),
  durum text not null check (durum in ('verdi', 'geri_aldi')),
  at timestamptz not null default now()
);
create index if not exists ai_riza_uid_at on public.ai_riza (uid, at desc);
alter table public.ai_riza enable row level security;
-- politika yok: istemci tabloya doğrudan erişemez, yalnız aşağıdaki fonksiyonla kendi kaydını ekler
revoke all on table public.ai_riza from public, anon, authenticated;
revoke all on sequence public.ai_riza_id_seq from public, anon, authenticated;

-- İstemci: rıza verildi / geri alındı. Kimlik oturumdan alınır (başkası adına yazılamaz).
-- Kötüye kullanım sınırı: kişi başı günde en çok 20 kayıt (fazlası sessizce yok sayılır).
create or replace function public.ai_riza_kaydet(p_surum text, p_durum text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'oturum yok' using errcode = '28000'; end if;
  if p_durum is null or p_durum not in ('verdi', 'geri_aldi') then raise exception 'geçersiz durum' using errcode = '22023'; end if;
  if p_surum is null or p_surum !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}[a-z]?$' then raise exception 'geçersiz sürüm' using errcode = '22023'; end if;
  if (select count(*) from public.ai_riza where uid = v_uid and at > now() - interval '1 day') >= 20 then return false; end if;
  insert into public.ai_riza (uid, surum, durum) values (v_uid, p_surum, p_durum);
  return true;
end $$;
revoke execute on function public.ai_riza_kaydet(text, text) from public, anon;
grant execute on function public.ai_riza_kaydet(text, text) to authenticated;
